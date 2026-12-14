#!/usr/bin/env python3
"""从公开 GitHub 仓库下载 .w3g 录像，按 sha1 去重。

用法:
    python3 scripts/fetch-replays.py
    python3 scripts/fetch-replays.py --out corpus/replays --repo owner/name --repo other/repo

依赖:
    - gh CLI（已登录，`gh auth status`）—— 用 GitHub API 列文件树
    - curl —— 下载走环境变量 HTTPS_PROXY / https_proxy（没设就直连）

输出:
    <out>/<owner>__<repo>/<文件名>.w3g
    <out>/manifest.json   每个仓库的分支、文件路径、大小

注意: 录像**不进仓库**（体积大且来源各异），corpus/ 已在 .gitignore 里。
"""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import os
import subprocess
import sys
import urllib.parse

DEFAULT_REPOS = [
    "PBug90/w3gjs",
    "PBug90/w3gphp",
    "l-Fingon-l/ReplayParser",
    "efskap/warcrumb",
    "rav3n/wc3_viewer",
    "dd-ta/w3g-parser",
    "tofik-mamishov/w3bigdata-parser",
]


def sha1_bytes(data: bytes) -> str:
    return hashlib.sha1(data).hexdigest()


def sha1_file(path: str) -> str:
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def gh(*args: str) -> str | None:
    result = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=120)
    if result.returncode != 0:
        print(f"  gh 失败: {result.stderr.strip()[:200]}", file=sys.stderr)
        return None
    return result.stdout.strip()


def list_w3g(repo: str) -> list[dict]:
    branch = gh("api", f"repos/{repo}", "--jq", ".default_branch")
    if not branch:
        return []
    tree = gh("api", f"repos/{repo}/git/trees/{branch}?recursive=1")
    if not tree:
        return []
    entries = [e for e in json.loads(tree)["tree"] if e["path"].lower().endswith(".w3g")]
    return [{"repo": repo, "branch": branch, "path": e["path"], "size": e.get("size", 0)} for e in entries]


def download(row: dict, dest_dir: str, proxy: str | None) -> tuple[dict, str | None, str | None]:
    os.makedirs(dest_dir, exist_ok=True)
    dest = os.path.join(dest_dir, os.path.basename(row["path"]))
    url = f"https://raw.githubusercontent.com/{row['repo']}/{row['branch']}/{urllib.parse.quote(row['path'])}"
    cmd = ["curl", "--max-time", "180", "--retry", "2", "-fsSL", "-o", dest]
    if proxy:
        cmd[1:1] = ["-x", proxy]
    cmd.append(url)
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        if os.path.exists(dest):
            os.remove(dest)
        return row, None, result.stderr.strip()[:160]
    return row, dest, None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", default="corpus/replays", help="下载目录（默认 corpus/replays）")
    parser.add_argument("--repo", action="append", dest="repos", help="仓库 owner/name，可重复；默认用内置列表")
    parser.add_argument("--existing", action="append", default=None, help="已有录像目录，用于去重（默认 replays）")
    parser.add_argument("--jobs", type=int, default=8, help="并行下载数")
    args = parser.parse_args()

    repos = args.repos or DEFAULT_REPOS
    existing_dirs = args.existing if args.existing is not None else ["replays"]
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")

    seen: dict[str, str] = {}
    for directory in existing_dirs:
        if not os.path.isdir(directory):
            continue
        for name in os.listdir(directory):
            path = os.path.join(directory, name)
            if os.path.isfile(path):
                seen[sha1_file(path)] = path
    print(f"已有指纹 {len(seen)} 个；代理: {proxy or '（直连）'}")

    rows: list[dict] = []
    for repo in repos:
        entries = list_w3g(repo)
        print(f"{repo}: {len(entries)} 个 .w3g")
        rows.extend(entries)
    if not rows:
        print("没有找到任何 .w3g", file=sys.stderr)
        return 1

    os.makedirs(args.out, exist_ok=True)
    with open(os.path.join(args.out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)

    added = duplicates = failed = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = [
            pool.submit(download, row, os.path.join(args.out, row["repo"].replace("/", "__")), proxy)
            for row in rows
        ]
        for future in concurrent.futures.as_completed(futures):
            row, dest, error = future.result()
            label = f"{row['repo']}/{os.path.basename(row['path'])}"
            if error or dest is None:
                failed += 1
                print(f"  失败 {label}: {error}")
                continue
            digest = sha1_file(dest)
            if digest in seen:
                duplicates += 1
                os.remove(dest)
                print(f"  重复 {label} == {os.path.basename(seen[digest])}")
                continue
            seen[digest] = dest
            added += 1
            print(f"  + {label} ({os.path.getsize(dest) // 1024}KB)")

    print(f"\n新增 {added}，重复 {duplicates}，失败 {failed}；清单 {len(rows)} 个 -> {args.out}/manifest.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
