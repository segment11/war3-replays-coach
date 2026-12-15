#!/usr/bin/env python3
"""生成四族基础数据全表（1.27 基准 + 其他版本差异）。

用法:
    python3 scripts/gen-gamedata-full.py

输出: reference/gamedata-full.md

数据来源: corpus/war3-data/<版本>/war3-data.json（由 fetch-war3-data.py + war3-data-to-json.py 从原版 SLK 生成）
    - 基准版本 1.27.1（enUS 名称 + 数值），中文名取自 1.24.4（同一平衡环境，已核对只差火枪手 HP）
    - 对比版本 1.30.4 / 1.32.8 / 3.0，只列与基准不同的字段

二本 / 三本升级成本不在 SLK 里，按「目标建筑造价 − 当前建筑造价」推导，
并用两条独立证据验证（见文档「0. 二本 / 三本升级」）。
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "corpus/war3-data"
OUT = ROOT / "reference/gamedata-full.md"

BASE = "1.27.1"
ZH = "1.24.4"
OTHERS = ["1.30.4", "1.32.8", "3.0"]
RACES = [("human", "人族"), ("orc", "兽族"), ("undead", "不死"), ("nightelf", "暗夜")]

TIER_CHAIN = {
    "human": ["htow", "hkee", "hcas"],
    "orc": ["ogre", "ostr", "ofrt"],
    "undead": ["unpl", "unp1", "unp2"],
    "nightelf": ["etol", "etoa", "etoe"],
}

UNIT_FIELDS = [
    ("goldcost", "金"),
    ("lumbercost", "木"),
    ("fused", "口粮"),
    ("bldtm", "建造(s)"),
    ("HP", "HP"),
    ("def", "护甲"),
    ("defType", "护甲类型"),
    ("mindmg1", "最小伤害"),
    ("maxdmg1", "最大伤害"),
    ("rangeN1", "射程"),
    ("cool1", "攻速(s)"),
    ("spd", "移速"),
]
UPGRADE_FIELDS = [
    ("goldbase", "金"),
    ("goldmod", "金/级"),
    ("lumberbase", "木"),
    ("lumbermod", "木/级"),
    ("timebase", "研究(s)"),
    ("timemod", "研究/级"),
    ("maxlevel", "等级"),
]


def load(version: str) -> dict:
    return json.loads((DATA / version / "war3-data.json").read_text(encoding="utf-8"))


def clean(value) -> str:
    if value is None:
        return "—"
    if isinstance(value, str):
        text = value.strip()
        return "—" if text in ("", "-", " - ") else text
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def requires(entity: dict) -> str:
    func = entity.get("func") or {}
    parts = []
    for key in ["Requires"] + [f"Requires{i}" for i in range(1, 10)]:
        value = func.get(key)
        if value and value not in ("-", " - "):
            parts.append(str(value))
    return ", ".join(parts) if parts else "—"


def trains(entity: dict) -> str:
    func = entity.get("func") or {}
    parts = [str(func[k]) for k in ("Trains", "Builds", "Researches") if func.get(k) and func[k] not in ("-", " - ")]
    return "；".join(parts) if parts else "—"


def is_hero(uid: str) -> bool:
    return uid[:1].isupper()


def stat(entity: dict, key: str):
    stats = entity.get("stats") or {}
    if key in stats:
        return stats[key]
    return (entity.get("data") or {}).get(key)


def rows_for(base: dict, zh: dict, race: str):
    units = base["units"]
    zh_units = zh["units"]
    buildings, army, heroes = [], [], []
    for uid, entity in units.items():
        if entity.get("race") != race:
            continue
        row = {
            "id": uid,
            "zh": zh_units.get(uid, {}).get("name", entity.get("name")),
            "en": entity.get("name"),
            "requires": requires(entity),
            "trains": trains(entity),
            "fields": {key: stat(entity, key) for key, _ in UNIT_FIELDS},
            "building": str(stat(entity, "isbldg")) == "1",
        }
        if is_hero(uid):
            heroes.append(row)
        elif row["building"]:
            buildings.append(row)
        else:
            army.append(row)
    upgrades = []
    for uid, entity in base["upgrades"].items():
        raw = entity.get("data") or {}
        if raw.get("race") != race:
            continue
        upgrades.append(
            {
                "id": uid,
                "zh": zh["upgrades"].get(uid, {}).get("name", entity.get("name")),
                "en": entity.get("name"),
                "requires": requires(entity),
                "fields": {key: raw.get(key) for key, _ in UPGRADE_FIELDS},
            }
        )
    return buildings, army, heroes, upgrades


def table(title: str, rows: list[dict], fields: list[tuple[str, str]], extra: list[tuple[str, str]]) -> list[str]:
    header = ["id", "中文名", "英文名"] + [label for _, label in fields] + [label for _, label in extra]
    lines = [f"**{title}**（{len(rows)} 个）", "", "| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    for row in rows:
        cells = [f"`{row['id']}`", clean(row["zh"]), clean(row["en"])]
        cells += [clean(row["fields"].get(key)) for key, _ in fields]
        cells += [clean(row.get(key)) for key, _ in extra]
        lines.append("| " + " | ".join(cells) + " |")
    lines.append("")
    return lines


def has_func(data: dict) -> bool:
    return any(
        entity.get("func")
        for kind in ("units", "abilities", "upgrades", "items")
        for entity in data.get(kind, {}).values()
    )


def diff_section(base: dict, other: dict, version: str) -> list[str]:
    lines = [f"### {version} 相对 1.27 的差异", ""]
    compare_requires = has_func(other)
    if not compare_requires:
        lines.append("（该版本的数据源没有 `*func.txt`，前置差异不比较）")
        lines.append("")
    found = 0
    for kind, fields in (("units", UNIT_FIELDS), ("upgrades", UPGRADE_FIELDS)):
        for uid, entity in other[kind].items():
            base_entity = base[kind].get(uid)
            if not base_entity:
                lines.append(f"- `{uid}` {entity.get('name')}：1.27 数据里没有这个条目（新增）")
                found += 1
                continue
            changes = []
            for key, label in fields:
                a, b = stat(base_entity, key), stat(entity, key)
                if clean(a) != clean(b):
                    changes.append(f"{label} {clean(a)} → {clean(b)}")
            if compare_requires:
                ra, rb = requires(base_entity), requires(entity)
                if ra != rb:
                    changes.append(f"前置 {ra} → {rb}")
            if changes:
                lines.append(f"- `{uid}` {base_entity.get('name')}：" + "；".join(changes))
                found += 1
    if not found:
        lines.append("（无差异）")
    lines.append("")
    return lines


def main() -> int:
    base = load(BASE)
    zh = load(ZH)
    lines: list[str] = [
        "# 四族基础数据全表（1.27 基准）",
        "",
        f"由 `scripts/gen-gamedata-full.py` 生成。数值与英文名取自 **{BASE}**，中文名取自 {ZH}（同一平衡环境，已核对只差火枪手 HP 505→535 与 3 个单位等级字段）。",
        "来源是原版游戏数据文件（SLK），不是二手网页；`corpus/war3-data/` 里有 1.24.4 / 1.27.1 / 1.30.4 / 1.32.8 / 3.0 五份。",
        "「前置」来自 `*func.txt` 的 `Requires`；建筑表里的「训练/研究」来自 `Trains` / `Builds` / `Researches`。",
        "升级表的金/木/时间是**第一级**的造价，`/级` 是每升一级的增量。",
        "中文名用 1.24.4 经典客户端译名；工具运行时用的是 1.32.8 官方译名（`src/ids.ts`），两者对照见 `reference/names.md`。",
        "",
        "## 0. 二本 / 三本升级（推导值）",
        "",
        "二本 / 三本升级不在 `upgradedata.slk` 里（四个版本都没有），按 **目标建筑造价 − 当前建筑造价** 推导，升级时间取目标建筑的建造时间。",
        "两条独立验证：",
        "1. 补丁说明「1.32.9 城堡研究金 360 → 320」与推导完全一致（1.27 城堡 1065−705=360；3.0 里城堡造价改成 1025，1025−705=320）；",
        "2. 录像实测：1,350 局里「二本订单 → 第一个需要二本的建筑」的最短间隔是 **141 秒**，与推导的 140 秒升级时间吻合。",
        "",
        "| 种族 | 升级 | 金 | 木 | 时间(s) | 目标建筑造价 |",
        "|---|---|---|---|---|---|",
    ]
    for race, label in RACES:
        chain = TIER_CHAIN[race]
        for a, b in zip(chain, chain[1:]):
            sa, sb = base["units"][a]["stats"], base["units"][b]["stats"]
            lines.append(
                f"| {label} | {base['units'][a]['name']} → {base['units'][b]['name']} | "
                f"{sb['goldcost'] - sa['goldcost']} | {sb['lumbercost'] - sa['lumbercost']} | {clean(sb.get('buildTime'))} | "
                f"{sb['goldcost']}/{sb['lumbercost']} |"
            )
    lines.append("")

    for race, label in RACES:
        buildings, army, heroes, upgrades = rows_for(base, zh, race)
        lines += [f"## {RACES.index((race, label)) + 1}. {label}", ""]
        lines += table("建筑", buildings, UNIT_FIELDS, [("requires", "前置"), ("trains", "训练/研究")])
        lines += table("单位", army, UNIT_FIELDS, [("requires", "前置")])
        lines += table("英雄", heroes, UNIT_FIELDS, [("requires", "前置")])
        lines += table("升级", upgrades, UPGRADE_FIELDS, [("requires", "前置")])

    lines += ["## 5. 其他版本相对 1.27 的差异", ""]
    for version in OTHERS:
        if (DATA / version / "war3-data.json").exists():
            lines += diff_section(base, load(version), version)

    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"已写入 {OUT}（{len(lines)} 行）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
