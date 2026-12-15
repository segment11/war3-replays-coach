#!/usr/bin/env python3
"""把 corpus/war3-data/<版本>/ 下的 SLK + 字符串转成一个 JSON。

用法:
    python3 scripts/war3-data-to-json.py                # 全部已下载版本
    python3 scripts/war3-data-to-json.py --version 1.27.1
    python3 scripts/war3-data-to-json.py --summary      # 额外打印各族单位数与样例

输出: corpus/war3-data/<版本>/war3-data.json

结构（按 FourCC / alias 索引，JSON.parse 后 O(1) 取用）:
    {
      meta: { version, locale, source, generatedAt, counts },
      units:     { "<fourcc>": { id, name, race, stats, ui, balance, weapons[], abilities, data } },
      abilities: { "<alias>":  { id, name, data } },
      upgrades:  { "<id>":     { id, name, data } },
      items:     { "<id>":     { id, name, data } }
    }

说明:
    - SLK 是 SYLK 格式：C;X<列>;Y<行>;K<值>，省略的 X / Y 沿用上一个单元格
    - stats 是从 unitbalance / unitweapons / unitui 里挑出来的常用字段，方便直接用
    - ui / balance / data 保留原始列，字段名与游戏数据一致
"""

from __future__ import annotations

import argparse
import json
import os
import re
from datetime import datetime, timezone

ROOT = "corpus/war3-data"

UNIT_FILES = {
    "ui": "unitui.slk",
    "balance": "unitbalance.slk",
    "weapons": "unitweapons.slk",
    "abilities": "unitabilities.slk",
    "data": "unitdata.slk",
}
OTHER_FILES = {
    "abilities": "abilitydata.slk",
    "upgrades": "upgradedata.slk",
    "items": "itemdata.slk",
}

# unitbalance.slk 的真实列名（不同版本大小写/命名略有差异，取并集）
STATS_FROM_BALANCE = [
    "level", "type", "goldcost", "lumbercost", "fmade", "fused", "bldtm", "reptm",
    "HP", "realHP", "regenHP", "regenType", "mana0", "regenMana",
    "def", "defUp", "realdef", "defType", "spd", "minSpd", "maxSpd",
    "sight", "nsight", "STR", "INT", "AGI", "STRplus", "INTplus", "AGIplus",
    "Primary", "upgrades", "isbldg", "collision", "bountydice", "bountysides", "bountyplus",
    "stockMax", "stockRegen", "stockStart", "tilesets", "nbrandom",
]
# unitweapons.slk：第 1 武器（weapsOn >= 2 时另有第 2 武器，保留在 weapons 原始行里）
STATS_FROM_WEAPON = [
    "atkType1", "weapTp1", "targs1", "rangeN1", "RngBuff1", "cool1", "mincool1",
    "dice1", "sides1", "dmgplus1", "dmgUp1", "mindmg1", "avgdmg1", "maxdmg1",
    "dmgpt1", "backSw1", "DPS", "Farea1", "Harea1", "Qarea1", "targCount1",
]
STATS_FROM_UI = ["name", "unitClass", "special", "file", "unitSound", "hotkey"]

# 友好别名：stats 里除了原始列名，再给一份好记的名字
STATS_ALIASES = {
    "HP": "hp",
    "realHP": "hpReal",
    "def": "armor",
    "defType": "armorType",
    "spd": "speed",
    "bldtm": "buildTime",
    "reptm": "repairTime",
    "fused": "foodCost",
    "fmade": "foodProvided",
    "regenHP": "hpRegen",
    "regenMana": "manaRegen",
    "cool1": "attackCooldown",
    "rangeN1": "attackRange",
    "avgdmg1": "avgDamage",
    "mindmg1": "minDamage",
    "maxdmg1": "maxDamage",
    "atkType1": "attackType",
    "weapTp1": "weaponType",
    "targs1": "targets",
}


def split_fields(line: str) -> list[str]:
    fields: list[str] = []
    cur: list[str] = []
    in_quotes = False
    i = 0
    while i < len(line):
        ch = line[i]
        if ch == '"':
            if in_quotes and i + 1 < len(line) and line[i + 1] == '"':
                cur.append('""')
                i += 2
                continue
            in_quotes = not in_quotes
            cur.append(ch)
        elif ch == ";" and not in_quotes:
            fields.append("".join(cur))
            cur = []
        else:
            cur.append(ch)
        i += 1
    fields.append("".join(cur))
    return fields


def coerce(raw: str):
    if raw.startswith('"') and raw.endswith('"') and len(raw) >= 2:
        return raw[1:-1].replace('""', '"')
    if raw in ("TRUE", "FALSE"):
        return raw == "TRUE"
    try:
        return int(raw)
    except ValueError:
        pass
    try:
        return float(raw)
    except ValueError:
        pass
    return raw


def parse_slk(path: str) -> list[dict]:
    """返回数据行列表；每行是 {列名: 值}。第一行（Y=1）是表头。"""
    if not os.path.exists(path):
        return []
    header: dict[int, str] = {}
    rows: dict[int, dict[int, object]] = {}
    col = row = 0
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            if not line.startswith("C;"):
                continue
            value = None
            for field in split_fields(line.rstrip("\n"))[1:]:
                if not field:
                    continue
                tag, rest = field[0], field[1:]
                if tag == "X":
                    col = int(rest)
                elif tag == "Y":
                    row = int(rest)
                elif tag == "K":
                    value = coerce(rest)
            if value is None:
                continue
            if row == 1:
                header[col] = str(value)
            elif row > 1:
                rows.setdefault(row, {})[col] = value

    out: list[dict] = []
    for r in sorted(rows):
        record = {header.get(c, f"col{c}"): v for c, v in rows[r].items() if c in header}
        if record:
            out.append(record)
    return out


def parse_ini_dir(directory: str, suffix: str) -> dict[str, dict[str, str]]:
    """通用 INI 解析（strings / func 都是这个格式）。"""
    out: dict[str, dict[str, str]] = {}
    if not os.path.isdir(directory):
        return out
    for name in sorted(os.listdir(directory)):
        if not name.endswith(suffix):
            continue
        current: dict[str, str] | None = None
        with open(os.path.join(directory, name), encoding="utf-8", errors="replace") as f:
            for line in f:
                line = line.rstrip("\n").rstrip("\r")
                stripped = line.strip()
                if not stripped or stripped.startswith("//"):
                    continue
                if stripped.startswith("[") and "]" in stripped:
                    key = stripped[1 : stripped.index("]")].strip()
                    current = out.setdefault(key, {})
                    continue
                if current is None or "=" not in line:
                    continue
                k, _, v = line.partition("=")
                current[k.strip()] = v.strip().strip('"')
    return out


def parse_strings(directory: str) -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    if not os.path.isdir(directory):
        return out
    for name in sorted(os.listdir(directory)):
        if not name.endswith("strings.txt"):
            continue
        current: dict[str, str] | None = None
        with open(os.path.join(directory, name), encoding="utf-8", errors="replace") as f:
            for line in f:
                line = line.rstrip("\n").rstrip("\r")
                stripped = line.strip()
                if not stripped or stripped.startswith("//"):
                    continue
                if stripped.startswith("[") and "]" in stripped:
                    key = stripped[1 : stripped.index("]")].strip()
                    current = out.setdefault(key, {})
                    continue
                if current is None or "=" not in line:
                    continue
                k, _, v = line.partition("=")
                current[k.strip()] = v.strip().strip('"')
    return out


def pick(record: dict, keys: list[str]) -> dict:
    return {k: record[k] for k in keys if k in record}


ID_PATTERN = re.compile(r"^(unit\w*id|alias|upgradeid|itemid)$", re.I)


def first_key(record: dict) -> str | None:
    """各版本 ID 列名不同（unitWeapID / unitWeaponID …），按模式找。"""
    for key in record:
        if ID_PATTERN.match(key):
            return str(record[key])
    return None


def build_version(version_dir: str) -> dict:
    data_dir = os.path.join(version_dir, "data")
    strings = parse_strings(os.path.join(version_dir, "strings"))
    funcs = parse_ini_dir(os.path.join(version_dir, "func"), "func.txt")

    def load(name: str) -> list[dict]:
        return parse_slk(os.path.join(data_dir, name))

    ui_rows = {first_key(r): r for r in load(UNIT_FILES["ui"]) if first_key(r)}
    balance_rows = {first_key(r): r for r in load(UNIT_FILES["balance"]) if first_key(r)}
    weapon_rows: dict[str, list[dict]] = {}
    for record in load(UNIT_FILES["weapons"]):
        key = first_key(record)
        if key:
            weapon_rows.setdefault(key, []).append(record)
    ability_rows = {first_key(r): r for r in load(UNIT_FILES["abilities"]) if first_key(r)}
    unitdata_rows = {first_key(r): r for r in load(UNIT_FILES["data"]) if first_key(r)}

    units: dict[str, dict] = {}
    for unit_id, ui in ui_rows.items():
        balance = balance_rows.get(unit_id, {})
        weapons = weapon_rows.get(unit_id, [])
        unitdata = unitdata_rows.get(unit_id, {})
        name = strings.get(unit_id, {}).get("Name") or ui.get("name") or unit_id
        stats = {}
        stats.update(pick(balance, STATS_FROM_BALANCE))
        if weapons:
            stats.update(pick(weapons[0], STATS_FROM_WEAPON))
        stats.update({f"ui.{k}": v for k, v in pick(ui, STATS_FROM_UI).items() if k != "name"})
        stats.update({alias: stats[raw] for raw, alias in STATS_ALIASES.items() if raw in stats})
        race = unitdata.get("race")
        race_source = "unitdata"
        if not race:
            path = str(ui.get("file", ""))
            match = re.search(r"units\\+([a-z]+)\\+", path, re.I)
            race = match.group(1).lower() if match else None
            race_source = "unitui.file" if race else "unknown"
        units[unit_id] = {
            "id": unit_id,
            "name": name,
            "race": race,
            "raceSource": race_source,
            "stats": stats,
            "ui": ui,
            "balance": balance,
            "weapons": weapons,
            "abilities": ability_rows.get(unit_id, {}),
            "data": unitdata,
            "func": funcs.get(unit_id, {}),
        }

    def simple(rows: list[dict]) -> dict[str, dict]:
        out: dict[str, dict] = {}
        for record in rows:
            key = first_key(record)
            if not key:
                continue
            out[key] = {
                "id": key,
                "name": strings.get(key, {}).get("Name") or key,
                "data": record,
                "func": funcs.get(key, {}),
            }
        return out

    legend: list[dict] = []
    legend_path = os.path.join(data_dir, "upgradeeffectmetadata.slk")
    if os.path.exists(legend_path):
        for row in parse_slk(legend_path):
            if row.get("effectID"):
                legend.append(
                    {
                        "effectID": row["effectID"],
                        "comment": row.get("comment"),
                        "dataType": row.get("dataType"),
                        "field": row.get("ID"),
                        "type": row.get("type"),
                    }
                )

    return {
        "effectLegend": legend,
        "meta": {
            "version": os.path.basename(version_dir),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "counts": {
                "units": len(units),
                "abilities": len(load(OTHER_FILES["abilities"])),
                "upgrades": len(load(OTHER_FILES["upgrades"])),
                "items": len(load(OTHER_FILES["items"])),
                "strings": len(strings),
            },
        },
        "units": units,
        "abilities": simple(load(OTHER_FILES["abilities"])),
        "upgrades": simple(load(OTHER_FILES["upgrades"])),
        "items": simple(load(OTHER_FILES["items"])),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--version", action="append", dest="versions", help="只处理指定版本（可重复）")
    parser.add_argument("--summary", action="store_true", help="打印各族单位数与样例")
    args = parser.parse_args()

    if not os.path.isdir(ROOT):
        print(f"找不到 {ROOT}，先跑 scripts/fetch-war3-data.py", file=os.sys.stderr)
        return 1

    for name in sorted(os.listdir(ROOT)):
        version_dir = os.path.join(ROOT, name)
        if not os.path.isdir(version_dir):
            continue
        if args.versions and name not in args.versions:
            continue
        payload = build_version(version_dir)
        manifest_path = os.path.join(ROOT, "manifest.json")
        if os.path.exists(manifest_path):
            with open(manifest_path, encoding="utf-8") as f:
                for source in json.load(f).get("sources", []):
                    if source["version"] == name:
                        payload["meta"].update({"locale": source["locale"], "source": source["repo"]})
        out_path = os.path.join(version_dir, "war3-data.json")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        size = os.path.getsize(out_path)
        counts = payload["meta"]["counts"]
        print(f"{name}: 单位 {counts['units']} | 技能 {counts['abilities']} | 科技 {counts['upgrades']} | 物品 {counts['items']} | 字符串 {counts['strings']} -> {out_path} ({size / 1e6:.2f}MB)")

        if args.summary:
            by_race: dict[str, int] = {}
            for unit in payload["units"].values():
                by_race[str(unit.get("race"))] = by_race.get(str(unit.get("race")), 0) + 1
            print("  种族分布:", by_race)
            for probe in ("earc", "edoc", "hfoo", "ogru", "uaco"):
                unit = payload["units"].get(probe)
                if unit:
                    print(f"  {probe} {unit['name']}: {json.dumps(unit['stats'], ensure_ascii=False)[:220]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
