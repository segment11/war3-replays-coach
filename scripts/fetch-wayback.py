#!/usr/bin/env python3
"""从 Wayback Machine 枚举某个域名下的 .w3g 录像并下载（按 sha1 去重）。

用法:
    python3 scripts/fetch-wayback.py --site wcreplays.com
    python3 scripts/fetch-wayback.py --site arbse.net --limit 500 --out corpus/classic

流程:
    1. CDX API 列出该域名下所有被存档的 .w3g 原始 URL（collapse=urlkey 去重）
    2. 逐个从 https://web.archive.org/web/<timestamp>id_/<original> 下载
    3. 按 sha1 去重，写 manifest.json

注意: Wayback 会对高频请求限流，脚本默认 4 并发 + 0.4s 间隔，失败重试 2 次。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor

UA = "war3-replays-coach/0.1 (research; https://github.com/segment11/war3-replays-coach; dingyong87@163.com)"
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")


def curl(url: str, dest: str | None = None, timeout: int = 120) -> tuple[bool, str, str]:
    """返回 (是否 200, HTTP 状态码, 响应体)。状态码用于区分「存档不存在（404）」和「临时失败」。"""
    # -g（globoff）：录像 URL 里带 [ ]，不加会被 curl 当成通配符
    cmd = ["curl", "-g", "-sL", "-A", UA, "--max-time", str(timeout), "-w", "\n%{http_code}"]
    if PROXY:
        cmd[1:1] = ["-x", PROXY]
    if dest:
        cmd += ["-o", dest]
    cmd.append(url)
    out = subprocess.run(cmd, capture_output=True, text=True)
    body, _, code = out.stdout.rpartition("\n")
    code = code.strip()
    return code == "200", code, body


def cdx_rows(site: str, limit: int) -> list[tuple[str, str]]:
    params = {
        "url": site,
        "matchType": "domain",
        "output": "json",
        "limit": str(limit),
        "collapse": "urlkey",
        "filter": "original:.*\\.w3g.*",
    }
    url = "https://web.archive.org/cdx/search/cdx?" + urllib.parse.urlencode(params)
    for attempt in range(3):
        ok, _code, body = curl(url, timeout=180)
        if ok and body.strip().startswith("["):
            data = json.loads(body)
            return [(row[1], row[2]) for row in data[1:]]
        time.sleep(3 * (attempt + 1))
    return []


def safe_name(original: str) -> str:
    """下载 URL 形如 Download.aspx?ReplayID=123&File=...，直接取 basename 会撞名，
    所以优先用 ReplayID，否则在名字后面加 URL 的短哈希。"""
    match = re.search(r"[?&]ReplayID=(\d+)", original)
    if match:
        return f"rn_{match.group(1)}.w3g"
    name = urllib.parse.unquote(original.rsplit("/", 1)[-1])
    name = re.sub(r"[^\w.\-一-鿿]+", "_", name)[:120] or "replay"
    digest = hashlib.sha1(original.encode("utf-8")).hexdigest()[:8]
    return f"{name}_{digest}.w3g"


def sha1_file(path: str) -> str:
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--site", required=True, help="域名，例如 wcreplays.com")
    parser.add_argument("--limit", type=int, default=3000, help="CDX 最多取多少条")
    parser.add_argument("--out", default="corpus/classic")
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--delay", type=float, default=0.4)
    parser.add_argument("--list-only", action="store_true", help="只列 URL，不下载")
    parser.add_argument("--path-regex", help="只下载原始 URL 路径匹配该正则的条目（客户端过滤）")
    parser.add_argument("--cdx-file", help="直接用已抓好的 CDX JSON（避免重复查询，格式同 CDX output=json）")
    parser.add_argument("--max", type=int, default=0, help="最多下载多少个（0 = 不限）")
    parser.add_argument("--timeout", type=int, default=60, help="单个文件下载超时（秒）")
    args = parser.parse_args()

    if args.cdx_file:
        with open(args.cdx_file, encoding="utf-8") as f:
            data = json.load(f)
        rows = [(row[1], row[2]) for row in data[1:]]
        print(f"{args.site}: 从 {args.cdx_file} 读到 {len(rows)} 个 .w3g URL")
    else:
        rows = cdx_rows(args.site, args.limit)
        print(f"{args.site}: CDX 命中 {len(rows)} 个 .w3g URL")
    if args.path_regex:
        pattern = re.compile(args.path_regex)
        rows = [row for row in rows if pattern.search(row[1])]
        print(f"  路径过滤后剩 {len(rows)} 个")
    if not rows:
        return 1
    if args.list_only:
        for ts, original in rows[:20]:
            print(f"  {ts} {original}")
        return 0

    if args.max:
        rows = rows[: args.max]
        print(f"  只下前 {len(rows)} 个")
    out_dir = os.path.join(args.out, args.site.replace("/", "_"))
    os.makedirs(out_dir, exist_ok=True)
    existing: dict[str, str] = {}
    for name in os.listdir(out_dir):
        path = os.path.join(out_dir, name)
        if os.path.isfile(path):
            existing[sha1_file(path)] = path
    print(f"已有 {len(existing)} 个文件")

    manifest_path = os.path.join(out_dir, "manifest.json")
    manifest: list[dict] = []
    if os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf-8") as f:
            manifest = json.load(f)

    def work(row: tuple[str, str]) -> tuple[str, str, str | None, str]:
        ts, original = row
        url = f"https://web.archive.org/web/{ts}id_/{original}"
        dest = os.path.join(out_dir, safe_name(original))
        if os.path.exists(dest):
            return original, dest, None, "exists"
        for attempt in range(3):
            ok, status, _ = curl(url, dest=dest, timeout=args.timeout)
            try:
                if ok and os.path.exists(dest) and os.path.getsize(dest) > 1000:
                    with open(dest, "rb") as f:
                        head = f.read(32)  # 魔数 "Warcraft III recorded game" 有 26 字节，读 24 会截断
                    # 存档站有时会返回 HTML 错误页，录像文件头必须是 "Warcraft III recorded game"
                    if head.startswith(b"Warcraft III recorded game"):
                        return original, dest, url, "ok"
                    break  # 拿到的是错误页，重试没有意义
            except FileNotFoundError:
                # 同一个 ReplayID 可能对应多条存档 URL，另一个线程已经处理并删掉了同名文件
                return original, dest, url, "exists"
            if status == "404":
                break  # 这个时间戳没有存档，重试也没有意义
            time.sleep(2 * (attempt + 1))
        if os.path.exists(dest):
            os.remove(dest)
        return original, dest, url, "failed"

    added = dup = failed = 0
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for i, (original, dest, url, status) in enumerate(pool.map(work, rows), 1):
            if status == "failed":
                failed += 1
                continue
            if status == "exists":
                dup += 1
                continue
            try:
                digest = sha1_file(dest)
            except FileNotFoundError:
                dup += 1
                continue
            if digest in existing:
                os.remove(dest)
                dup += 1
                continue
            existing[digest] = dest
            added += 1
            manifest.append({"original": original, "url": url, "file": dest, "bytes": os.path.getsize(dest)})
            if i % 25 == 0:
                print(f"  [{i}/{len(rows)}] 新增 {added} 重复 {dup} 失败 {failed}", flush=True)
            time.sleep(args.delay)

    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f"{args.site}: 新增 {added}，重复 {dup}，失败 {failed} -> {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
