#!/usr/bin/env python3
"""从已抓取的网页里提取 .w3g 直链并下载（按 sha1 去重）。

用法:
    python3 scripts/fetch-w3g-links.py corpus/liquipedia/html/map_Amazonia.html
    python3 scripts/fetch-w3g-links.py --urls urls.txt --out corpus/map-replays
    python3 scripts/fetch-w3g-links.py page.html --delay 1.0

说明:
    - 只下载页面里已经出现的直链，不会去爬目录（archive.toom.io 的目录列表是 403）
    - 原始 HTML 建议放在 corpus/ 下（已 gitignore）；下载结果默认放 corpus/map-replays/
    - 下载走环境变量 HTTPS_PROXY / https_proxy
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse

UA = "war3-replays-coach/0.1 (research; https://github.com/segment11/war3-replays-coach; dingyong87@163.com)"
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
LINK_PATTERN = re.compile(r'href="([^"]+\.w3g(?:\?[^"]*)?)"', re.I)


def sha1_file(path: str) -> str:
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def extract_links(paths: list[str]) -> list[tuple[str, str]]:
    """返回 [(来源页, 直链)]，去重且保持顺序。"""
    out: list[tuple[str, str]] = []
    seen: set[str] = set()
    for path in paths:
        with open(path, encoding="utf-8", errors="replace") as f:
            text = f.read()
        for raw in LINK_PATTERN.findall(text):
            url = html.unescape(raw)
            if url.startswith("/"):
                continue
            if url in seen:
                continue
            seen.add(url)
            out.append((os.path.basename(path), url))
    return out


def safe_name(url: str) -> str:
    name = urllib.parse.unquote(url.rsplit("/", 1)[-1])
    name = re.sub(r"[^\w.\-一-鿿]+", "_", name)
    return name[:150] or "replay.w3g"


def download(url: str, dest: str) -> bool:
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    cmd = ["curl", "-sL", "-A", UA, "--max-time", "180", "-fsS", "-o", dest]
    if PROXY:
        cmd[1:1] = ["-x", PROXY]
    cmd.append(url)
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        if os.path.exists(dest):
            os.remove(dest)
        print(f"  失败 {url[:90]}: {result.stderr.strip()[:120]}")
        return False
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pages", nargs="*", help="要扫描的 HTML 文件")
    parser.add_argument("--urls", help="每行一个直链的文本文件")
    parser.add_argument("--out", default="corpus/map-replays")
    parser.add_argument("--delay", type=float, default=0.8, help="每次下载间隔（秒）")
    args = parser.parse_args()

    links = extract_links(args.pages)
    if args.urls:
        with open(args.urls, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    links.append((os.path.basename(args.urls), line))
    if not links:
        print("没有找到 .w3g 直链", file=sys.stderr)
        return 1

    os.makedirs(args.out, exist_ok=True)
    existing: dict[str, str] = {}
    for name in os.listdir(args.out):
        path = os.path.join(args.out, name)
        if os.path.isfile(path):
            existing[sha1_file(path)] = path

    print(f"发现 {len(links)} 个直链，已存在 {len(existing)} 个文件")
    added, dup, failed = 0, 0, 0
    manifest = []
    for source, url in links:
        dest = os.path.join(args.out, safe_name(url))
        if os.path.exists(dest):
            dup += 1
            continue
        if not download(url, dest):
            failed += 1
            time.sleep(args.delay)
            continue
        digest = sha1_file(dest)
        if digest in existing:
            os.remove(dest)
            dup += 1
            print(f"  重复 {safe_name(url)[:60]}")
            continue
        existing[digest] = dest
        added += 1
        manifest.append({"source": source, "url": url, "file": dest, "bytes": os.path.getsize(dest)})
        print(f"  + {safe_name(url)[:70]} ({os.path.getsize(dest) // 1024}KB)")
        time.sleep(args.delay)

    with open(os.path.join(args.out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f"\n新增 {added}，重复 {dup}，失败 {failed} -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
