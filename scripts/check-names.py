#!/usr/bin/env python3
"""校对 src/ids.ts 的中文名覆盖表（ZH）与官方游戏数据。

用法:
    python3 scripts/check-names.py                 # 用 1.32.8 zhCN（缺失则回退 1.24.4）
    python3 scripts/check-names.py --version 1.24.4
    python3 scripts/check-names.py --json corpus/name-audit.json

检查三件事:
    1. ZH 里每个 id 在官方数据里的正式中文名，和我们写的是否一致
    2. src/war3data.ts 的各个分类集合里，有没有 id 没中文名 / 类型不对
    3. 我们映射了但官方数据里不存在的 id
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ZH_SRC = ROOT / "src/ids.ts"
WAR3DATA = ROOT / "src/war3data.ts"
DATA_ROOT = ROOT / "corpus/war3-data"

# 集合名 → 期望的官方实体类型
EXPECTED_KIND = {
    "TIER2_IDS": "units",
    "TIER3_IDS": "units",
    "BASE_IDS": "units",
    "PRODUCTION_IDS": "units",
    "SUPPLY_IDS": "units",
    "TOWER_IDS": "units",
    "ZIGGURAT_IDS": "units",
    "ALTAR_IDS": "units",
    "SHOP_IDS": "units",
    "TECH_BUILDING_IDS": "units",
    "WORKER_IDS": "units",
    "KEY_UNIT_IDS": "units",
    "NE_TECH_UNIT_IDS": "units",
    "NE_COMBAT_UPGRADE_IDS": "upgrades",
}


def parse_zh() -> dict[str, str]:
    text = ZH_SRC.read_text(encoding="utf-8")
    start = text.index("const ZH: Mapping = {")
    end = text.index("\n};", start)
    body = text[start:end]
    return dict(re.findall(r'^\s*([A-Za-z0-9_]{1,8}):\s*"([^"]*)"', body, re.M))


def parse_aliases() -> dict[str, list[str]]:
    text = ZH_SRC.read_text(encoding="utf-8")
    start = text.find("const ZH_ALIASES")
    if start < 0:
        return {}
    end = text.index("\n};", start)
    out: dict[str, list[str]] = {}
    for line in text[start:end].splitlines():
        # 别名里可能带 "]"（例如「战争之树[二本]」），所以按整行匹配而不是 [^\]]*
        match = re.match(r"\s*([A-Za-z0-9_]{1,8}):\s*(\[.*\])\s*,?\s*$", line)
        if match:
            out[match.group(1)] = json.loads(match.group(2))
    return out


def parse_sets() -> dict[str, list[str]]:
    text = WAR3DATA.read_text(encoding="utf-8")
    sets: dict[str, list[str]] = {}
    for match in re.finditer(r"export const (\w+) = new Set\(\[([^\]]*)\]\)", text):
        sets[match.group(1)] = re.findall(r'"([^"]+)"', match.group(2))
    return sets


def load_official(version: str) -> dict[str, dict]:
    path = DATA_ROOT / version / "war3-data.json"
    if not path.exists():
        raise SystemExit(f"找不到 {path}，先跑 scripts/fetch-war3-data.py + war3-data-to-json.py")
    data = json.loads(path.read_text(encoding="utf-8"))
    out: dict[str, dict] = {}
    for kind in ("units", "abilities", "upgrades", "items"):
        for uid, entity in data[kind].items():
            out[uid] = {"kind": kind, "name": entity.get("name"), "race": entity.get("race")}
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--version", default="1.32.8", help="用哪个版本的官方数据（默认 1.32.8 zhCN）")
    parser.add_argument("--json", help="把结果写成 JSON")
    parser.add_argument("--markdown", help="把 id / 我们的名字 / 官方名的对照表写成 markdown")
    args = parser.parse_args()

    version = args.version
    if not (DATA_ROOT / version / "war3-data.json").exists():
        version = "1.24.4"
    official = load_official(version)
    zh = parse_zh()
    sets = parse_sets()

    same, prefixed, contains, different, missing = [], [], [], [], []
    for uid, ours in sorted(zh.items()):
        entry = official.get(uid)
        if not entry:
            missing.append((uid, ours))
            continue
        name = str(entry["name"])
        if ours == name:
            same.append((uid, ours))
        elif ours.endswith(f": {name}") or ours.endswith(f"：{name}"):
            prefixed.append((uid, ours, name))
        elif name in ours or ours in name:
            contains.append((uid, ours, name))
        else:
            different.append((uid, ours, name, entry["kind"]))

    print(f"官方数据版本 {version} | ZH 映射 {len(zh)} 条")
    print(f"  完全一致 {len(same)} | 带「英雄: 」前缀 {len(prefixed)} | 互相包含 {len(contains)} | 译名不同 {len(different)} | 官方数据里没有 {len(missing)}")

    print("\n=== 译名不同（需要逐个定夺）===")
    for uid, ours, name, kind in different:
        print(f"  {uid:6} [{kind:9}] 我们「{ours}」 | 官方「{name}」")

    print("\n=== 官方数据里没有的 id ===")
    for uid, ours in missing:
        print(f"  {uid:6} 我们「{ours}」")

    print("\n=== 分类集合检查 ===")
    problems = 0
    for set_name, ids in sets.items():
        if set_name not in EXPECTED_KIND:
            print(f"  {set_name:24} {len(ids):3} 个 | 按名字的集合，跳过 id 校验")
            continue
        expected = EXPECTED_KIND[set_name]
        no_name = [i for i in ids if i not in zh]
        wrong_kind = [i for i in ids if expected and i in official and official[i]["kind"] != expected]
        unknown = [i for i in ids if i not in official]
        status = "OK" if not (no_name or wrong_kind or unknown) else "有问题"
        print(f"  {set_name:24} {len(ids):3} 个 | {status}")
        if no_name:
            problems += len(no_name)
            print(f"      没有中文名: {', '.join(no_name)}")
        if wrong_kind:
            problems += len(wrong_kind)
            print(f"      类型不是 {expected}: " + ", ".join(f"{i}({official[i]['kind']})" for i in wrong_kind))
        if unknown:
            problems += len(unknown)
            print(f"      官方数据里没有: {', '.join(unknown)}")
    print(f"\n集合问题合计 {problems} 个")

    if args.markdown:
        en: dict[str, str] = {}
        for ver in ("3.0", "1.27.1"):
            en_path = DATA_ROOT / ver / "war3-data.json"
            if en_path.exists():
                data = json.loads(en_path.read_text(encoding="utf-8"))
                for kind in ("units", "abilities", "upgrades", "items"):
                    for uid, entity in data[kind].items():
                        en.setdefault(f"{ver}:{uid}", entity.get("name"))
        old: dict[str, str] = {}
        old_path = DATA_ROOT / "1.24.4" / "war3-data.json"
        if old_path.exists():
            data = json.loads(old_path.read_text(encoding="utf-8"))
            for kind in ("units", "abilities", "upgrades", "items"):
                for uid, entity in data[kind].items():
                    old[uid] = entity.get("name")
        aliases = parse_aliases()
        lines = [
            "# 名称对照表",
            "",
            "由 `scripts/check-names.py --markdown` 生成。",
            "**基准是 1.27（经典时代）**：1.24–1.28 同一平衡环境，经典客户端显示的是 1.24.4 译名；",
            "`src/ids.ts` 的主名用 1.32.8 官方译名（现代客户端），旧名 / 社区叫法在 `aliasesOf()`。",
            "",
            "| id | 1.27 基准译名（1.24.4） | 主名（1.32.8 官方） | 旧名 / 别名 | enUS(1.27.1) | enUS(3.0) | 类型 |",
            "|---|---|---|---|---|---|---|",
        ]
        for uid, ours in sorted(zh.items()):
            entry = official.get(uid)
            if not entry:
                lines.append(
                f"| `{uid}` | — | {ours} | {'、'.join(aliases.get(uid, [])) or '—'} | {en.get(f'1.27.1:{uid}', '—')} | {en.get(f'3.0:{uid}', '—')} | — | 官方 {version} 数据无此 id |"
            )
                continue
            name = str(entry["name"])
            if ours == name:
                diff = "一致"
            elif ours.endswith(f": {name}"):
                diff = "前缀"
            elif name in ours or ours in name:
                diff = "包含"
            elif name.isascii():
                diff = "官方无译名"
            else:
                diff = "社区译名"
            lines.append(
                f"| `{uid}` | {old.get(uid, '—')} | {ours} | {'、'.join(aliases.get(uid, [])) or '—'} | "
                f"{en.get(f'1.27.1:{uid}', '—')} | {en.get(f'3.0:{uid}', '—')} | {entry['kind']} |"
            )
        Path(args.markdown).write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"已写入 {args.markdown}")

    if args.json:
        payload = {
            "version": version,
            "same": same,
            "prefixed": prefixed,
            "contains": contains,
            "different": different,
            "missing": missing,
            "sets": {k: v for k, v in sets.items()},
        }
        Path(args.json).write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"已写入 {args.json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
