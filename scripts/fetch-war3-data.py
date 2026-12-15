#!/usr/bin/env python3
"""下载 War3 各版本的官方游戏数据（SLK + 字符串）到 corpus/war3-data/。

数据来自公开 GitHub 仓库里附带的游戏数据文件：
    sumneko/w3x2lni               1.24.4(zhCN) / 1.27.1(enUS) / 1.32.8(zhCN)
    MatthewMarinets/war3-ap-maps  1.30.4(enUS)
    hachamacha106/w3x2lni-reforged  warcraft-current = 3.0.x(enUS)

用法:
    python3 scripts/fetch-war3-data.py                # 全部版本
    python3 scripts/fetch-war3-data.py --version 1.27.1
    python3 scripts/fetch-war3-data.py --list         # 只看每个版本能下到什么

输出:
    corpus/war3-data/<版本>/data/<文件>      SLK 数据
    corpus/war3-data/<版本>/strings/<文件>   本地化字符串
    corpus/war3-data/<版本>/func/<文件>      科技前置 / 训练 / 研究关系（*func.txt）
    corpus/war3-data/manifest.json           来源、分支、文件清单

⚠️ 这些是暴雪的游戏数据文件，只放在 corpus/（已 gitignore），不要提交进仓库。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.parse

UA = "war3-replays-coach/0.1 (research; https://github.com/segment11/war3-replays-coach; dingyong87@163.com)"
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
OUT = "corpus/war3-data"

SOURCES = [
    {
        "version": "1.24.4",
        "locale": "zhCN",
        "repo": "sumneko/w3x2lni",
        "branch": "master",
        "data": "data/zhCN-1.24.4/mpq/units",
        "strings": "data/zhCN-1.24.4/mpq/units",
    },
    {
        "version": "1.27.1",
        "locale": "enUS",
        "repo": "sumneko/w3x2lni",
        "branch": "master",
        "data": "data/enUS-1.27.1/mpq/Units",
        "strings": "data/enUS-1.27.1/mpq/Units",
    },
    {
        "version": "1.30.4",
        "locale": "enUS",
        "repo": "MatthewMarinets/war3-ap-maps",
        "branch": "main",
        "data": "gamedata/1_30_4/units",
        "strings": "gamedata/1_30_4/enus-strings/units",
    },
    {
        "version": "1.32.8",
        "locale": "zhCN",
        "repo": "sumneko/w3x2lni",
        "branch": "master",
        "data": "data/zhCN-1.32.8/mpq/Units",
        "strings": "data/zhCN-1.32.8/mpq/Units",
    },
    {
        # war3-ap-maps 的 gamedata/2_0 被改过（弓箭手 150 金、护甲 small），不是原版，弃用
        "version": "3.0",
        "locale": "enUS",
        "repo": "hachamacha106/w3x2lni-reforged",
        "branch": "main",
        "data": "data/warcraft-current/mpq/units",
        "strings": "data/warcraft-current/mpq/units",
        "note": "指纹核对：含 Forsaken Paladin（3.0 新英雄）、火枪 cool 1.4（2.0.4）、弓箭手 HP 275（2.0.3）",
    },
]

# 需要的核心数据文件（大小写不敏感匹配）
DATA_FILES = [
    "unitui.slk",
    "unitbalance.slk",
    "unitweapons.slk",
    "unitabilities.slk",
    "unitdata.slk",
    "abilitydata.slk",
    "upgradedata.slk",
    "itemdata.slk",
]
# 描述列语义的元数据（可选）
META_FILES = ["unitmetadata.slk", "abilitymetadata.slk", "upgrademetadata.slk", "upgradeeffectmetadata.slk"]


def gh(*args: str) -> str | None:
    last = ""
    for attempt in range(4):
        result = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=180)
        if result.returncode == 0:
            return result.stdout.strip()
        last = result.stderr.strip()[:160]
        time.sleep(2 * (attempt + 1))
    print(f"  gh 失败: {last}", file=sys.stderr)
    return None


def list_dir(repo: str, branch: str, directory: str) -> dict[str, str]:
    """返回 {小写文件名: 实际路径}（只取该目录下的文件）。"""
    tree = gh("api", f"repos/{repo}/git/trees/{branch}?recursive=1")
    if not tree:
        return {}
    prefix = directory.rstrip("/") + "/"
    out: dict[str, str] = {}
    for entry in json.loads(tree)["tree"]:
        path = entry["path"]
        if entry["type"] != "blob" or not path.startswith(prefix):
            continue
        rest = path[len(prefix) :]
        if "/" in rest:
            continue
        out[rest.lower()] = path
    return out


def download(repo: str, branch: str, path: str, dest: str) -> bool:
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return True
    url = f"https://raw.githubusercontent.com/{repo}/{branch}/{urllib.parse.quote(path)}"
    cmd = ["curl", "-sL", "-A", UA, "--max-time", "120", "-fsS", "-o", dest]
    if PROXY:
        cmd[1:1] = ["-x", PROXY]
    cmd.append(url)
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        if os.path.exists(dest):
            os.remove(dest)
        print(f"  下载失败 {path}: {result.stderr.strip()[:120]}")
        return False
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--version", action="append", dest="versions", help="只抓指定版本（可重复）")
    parser.add_argument("--list", action="store_true", help="只列出能下到的文件，不下载")
    parser.add_argument("--out", default=OUT)
    args = parser.parse_args()

    sources = [s for s in SOURCES if not args.versions or s["version"] in args.versions]
    if not sources:
        print("没有匹配的版本", file=sys.stderr)
        return 1

    manifest: dict = {"sources": []}
    for source in sources:
        version = source["version"]
        print(f"\n=== {version} ({source['locale']}) — {source['repo']} ===")
        data_files = list_dir(source["repo"], source["branch"], source["data"])
        string_files = list_dir(source["repo"], source["branch"], source["strings"])
        wanted_data = [data_files[name] for name in DATA_FILES + META_FILES if name in data_files]
        wanted_strings = [path for name, path in sorted(string_files.items()) if name.endswith("strings.txt")]
        wanted_func = [path for name, path in sorted(string_files.items()) if name.endswith("func.txt")]
        print(f"  数据文件 {len(wanted_data)}/{len(DATA_FILES) + len(META_FILES)}，字符串 {len(wanted_strings)}，func {len(wanted_func)}")
        if args.list:
            for path in wanted_data:
                print(f"    data    {path}")
            for path in wanted_strings[:8]:
                print(f"    strings {path}")
            continue

        base = os.path.join(args.out, version)
        ok = 0
        for path in wanted_data:
            if download(source["repo"], source["branch"], path, os.path.join(base, "data", os.path.basename(path).lower())):
                ok += 1
        for path in wanted_strings:
            if download(source["repo"], source["branch"], path, os.path.join(base, "strings", os.path.basename(path).lower())):
                ok += 1
        for path in wanted_func:
            if download(source["repo"], source["branch"], path, os.path.join(base, "func", os.path.basename(path).lower())):
                ok += 1
        print(f"  已下载 {ok} 个文件 -> {base}")
        manifest["sources"].append({**source, "files": ok, "data": wanted_data, "strings": wanted_strings})

    if not args.list:
        os.makedirs(args.out, exist_ok=True)
        with open(os.path.join(args.out, "manifest.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        print(f"\n清单 -> {os.path.join(args.out, 'manifest.json')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
