#!/usr/bin/env python3
"""深度列出仓库里的 .w3g（处理 GitHub recursive tree 被截断的情况）。

用法: python3 scripts/list-repo-replays.py owner/name [owner/name ...]
"""
from __future__ import annotations

import json
import subprocess
import sys


def gh(*args: str):
    r = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        return None, r.stderr.strip()[:200]
    return json.loads(r.stdout), None


def list_replays(repo: str, max_nodes: int = 4000) -> tuple[list[dict], str | None]:
    info, err = gh("api", f"repos/{repo}")
    if info is None:
        return [], err
    branch = info["default_branch"]
    ref, err = gh("api", f"repos/{repo}/git/ref/heads/{branch}")
    if ref is None:
        return [], err
    root = ref["object"]["sha"]

    found: list[dict] = []
    queue = [root]
    nodes = 0
    while queue and nodes < max_nodes:
        sha = queue.pop()
        nodes += 1
        tree, err = gh("api", f"repos/{repo}/git/trees/{sha}")
        if tree is None:
            return found, err
        for entry in tree.get("tree", []):
            path = entry.get("path", "")
            if entry["type"] == "tree":
                queue.append(entry["sha"])
            elif entry["type"] == "blob" and path.lower().endswith(".w3g"):
                found.append({"path": path, "size": entry.get("size", 0), "sha": entry["sha"]})
    if queue:
        return found, f"节点数超限（{max_nodes}），可能没列全"
    return found, None


def main() -> int:
    repos = sys.argv[1:]
    if not repos:
        print(__doc__)
        return 1
    for repo in repos:
        found, err = list_replays(repo)
        total = sum(f["size"] for f in found)
        print(f"\n=== {repo}: {len(found)} 个 .w3g，{total / 1e6:.1f}MB{'（' + err + '）' if err else ''}")
        for f in found[:15]:
            print(f"  {f['size'] // 1024:>6}KB  {f['path']}")
        if len(found) > 15:
            print(f"  ... 还有 {len(found) - 15} 个")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
