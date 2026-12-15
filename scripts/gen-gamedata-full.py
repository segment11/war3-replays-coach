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
import re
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

EFFECT_ZH = {
    "radl": "攻击伤害衰减", "rart": "护甲类型", "rasd": "溅射距离", "rasr": "溅射半径",
    "ratc": "攻击目标数", "ratd": "攻击骰子", "ratr": "射程", "rats": "攻速",
    "ratx": "攻击伤害", "raud": "光环范围", "rent": "缠绕金矿量", "renw": "启用武器",
    "rhpo": "生命%", "rhpr": "生命回复", "rhpx": "生命", "rlev": "技能等级",
    "rlum": "伐木量", "rman": "法力%", "rmin": "采金量", "rmnr": "法力回复",
    "rmnx": "法力", "rmov": "移速%", "rmvx": "移速", "rrai": "亡灵持续时间",
    "rroo": "根着地武器", "rsig": "视野", "rspi": "尖刺伤害", "rtma": "科技上限",
    "ruro": "根着地武器",
    "rarm": "护甲（每级 +defUp）",
    "rauv": "未知效果（rauv）",
}
WORKERS = ["hpea", "opeo", "uaco", "ewsp"]
HARVEST_IDS = {"Ahar", "Awha", "Aaha", "ANha", "Ahrl", "Ahr2", "Ahr3"}
GOLD_MINE_ABILITIES = ["Agld", "Aegm", "Abgm"]

UNIT_FIELDS = [
    ("goldcost", "金"),
    ("lumbercost", "木"),
    ("fused", "口粮"),
    ("bldtm", "建造(s)"),
    ("HP", "HP"),
    ("def", "护甲"),
    ("defUp", "护甲/级"),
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


def effect_legend() -> dict[str, str]:
    """升级效果 id → 含义（基准版本没有该文件时用 1.30.4 / 3.0 的，id 跨版本稳定）。"""
    for version in [BASE, *OTHERS]:
        path = DATA / version / "war3-data.json"
        if not path.exists():
            continue
        rows = json.loads(path.read_text(encoding="utf-8")).get("effectLegend") or []
        if rows:
            return {row["effectID"]: str(row.get("comment") or "") for row in rows}
    return {}


def effects_text(raw: dict, legend: dict[str, str]) -> str:
    parts: list[str] = []
    for i in range(1, 6):
        eid = raw.get(f"effect{i}")
        if not eid or str(eid).strip() in ("_", "-", "", " - "):
            continue
        eid = str(eid).strip()
        name = EFFECT_ZH.get(eid) or legend.get(eid) or eid
        bits = []
        for key, label in ((f"base{i}", "基础"), (f"mod{i}", "每级"), (f"code{i}", "代码")):
            value = raw.get(key)
            if value not in (None, "-", " - ", ""):
                bits.append(f"{label} {clean(value)}")
        parts.append(f"{name}({eid})" + ("：" + "，".join(bits) if bits else ""))
    return "；".join(parts) or "—"


def ability_line(ability: dict) -> str:
    raw = ability.get("data") or {}
    levels = int(clean(raw.get("levels")) or 1) if str(raw.get("levels", "")).strip().isdigit() else 1

    def series(prefix: str, count: int = levels) -> str:
        values = []
        for i in range(1, count + 1):
            value = raw.get(f"{prefix}{i}")
            if value not in (None, "-", " - ", ""):
                values.append(clean(value))
        return "/".join(values) if values else "—"

    return (
        f"耗蓝 {series('Cost')}｜冷却 {series('Cool')}｜射程 {series('Rng')}｜持续 {series('Dur')}｜"
        f"DataA {series('DataA')}｜DataB {series('DataB')}"
    )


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


def entity(data: dict, uid: str) -> dict | None:
    """在 units / abilities / upgrades / items 里找这个 id。"""
    for kind in ("units", "abilities", "upgrades", "items"):
        if uid in data.get(kind, {}):
            return {"kind": kind, **data[kind][uid]}
    return None


def display_name(base: dict, zh: dict, uid: str, kind: str = "units") -> str:
    entity = base.get(kind, {}).get(uid) or {}
    zh_entity = zh.get(kind, {}).get(uid) or {}
    return str(zh_entity.get("name") or entity.get("name") or uid)


def is_hero(uid: str) -> bool:
    return uid[:1].isupper()


def stat(entity: dict, key: str):
    stats = entity.get("stats") or {}
    if key in stats:
        return stats[key]
    for section in ("balance", "data", "ui"):
        block = entity.get(section) or {}
        if key in block:
            return block[key]
    return None


def rows_for(base: dict, zh: dict, race: str, legend: dict[str, str]):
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
            "attrs": (
                f"力 {clean(stat(entity, 'STR'))}(+{clean(stat(entity, 'STRplus'))}) "
                f"敏 {clean(stat(entity, 'AGI'))}(+{clean(stat(entity, 'AGIplus'))}) "
                f"智 {clean(stat(entity, 'INT'))}(+{clean(stat(entity, 'INTplus'))}) "
                f"主属性 {clean(stat(entity, 'Primary'))}"
            ),
            "skills": (entity.get("abilities") or {}).get("heroAbilList") or "",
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
                "effects": effects_text(raw, legend),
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
    legend = effect_legend()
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
        buildings, army, heroes, upgrades = rows_for(base, zh, race, legend)
        lines += [f"## {RACES.index((race, label)) + 1}. {label}", ""]
        lines += table("建筑", buildings, UNIT_FIELDS, [("requires", "前置"), ("trains", "训练/研究")])
        lines += table("单位", army, UNIT_FIELDS, [("requires", "前置")])
        lines += table("英雄", heroes, UNIT_FIELDS, [("requires", "前置"), ("attrs", "属性")])
        lines += table("升级", upgrades, UPGRADE_FIELDS, [("requires", "前置"), ("effects", "效果")])

    # 采集与经济参数
    lines += ["## 5. 采集与经济参数", "", "工人与金矿的采集参数来自技能数据（`abilitydata.slk`）。字段语义是**推断**的：", ""]
    lines += ["| 实体 | 技能 | 名称 | 参数 |", "|---|---|---|---|"]
    for uid in WORKERS + GOLD_MINE_ABILITIES:
        ent = entity(base, uid)
        if not ent:
            continue
        if uid in WORKERS:
            abil_list = [a.strip() for a in str((ent.get("abilities") or {}).get("abilList") or "").split(",") if a.strip()]
            names = [display_name(base, zh, uid)]
            for code in abil_list:
                ability = base["abilities"].get(code)
                if not ability:
                    continue
                raw = ability.get("data") or {}
                if code not in HARVEST_IDS and not re.search(r"(?i)harvest|gather", str(ability.get("name", ""))):
                    continue
                lines.append(
                    f"| {names[0]} | `{code}` | {ability.get('name')} | "
                    f"持续 {clean(raw.get('Dur1'))}s｜DataA {clean(raw.get('DataA1'))}｜DataB {clean(raw.get('DataB1'))}｜DataC {clean(raw.get('DataC1'))} |"
                )
        else:
            ability = base["abilities"].get(uid)
            if ability:
                raw = ability.get("data") or {}
                lines.append(
                    f"| 金矿 | `{uid}` | {ability.get('name')} | "
                    f"DataA {clean(raw.get('DataA1'))}｜DataB {clean(raw.get('DataB1'))}｜DataC {clean(raw.get('DataC1'))}｜DataD {clean(raw.get('DataD1'))} |"
                )
    lines += [
        "",
        "推断口径：`Ahar`（农民 / 苦工）的 DataB=10、DataC=10 对应每趟 10 金 / 10 木；`Awha`（小精灵）是每 8 秒一趟、DataA=5；",
        "`Agld` 的 DataA=12500 是金矿容量。伐木效率的**升级**效果见各族升级表的「效果」列（人族 `Rhlh` → `rlum` 伐木量 +10/级）。",
        "",
    ]

    # 英雄技能
    lines += ["## 6. 英雄技能", "", "| 英雄 | 技能 | 名称 | 每级参数 |", "|---|---|---|---|"]
    for uid, ent in base["units"].items():
        if not is_hero(uid) or ent.get("race") not in ("human", "orc", "undead", "nightelf", "creeps"):
            continue
        hero_name = display_name(base, zh, uid)
        for code in [c.strip() for c in str((ent.get("abilities") or {}).get("heroAbilList") or "").split(",") if c.strip()]:
            ability = base["abilities"].get(code)
            if not ability:
                continue
            lines.append(f"| {hero_name} | `{code}` | {ability.get('name')} | {ability_line(ability)} |")
    lines.append("")

    # 商店物品
    shops_of: dict[str, list[str]] = {}
    for uid, ent in base["units"].items():
        func = ent.get("func") or {}
        items = []
        for key in ("Makeitems", "Sellitems"):
            value = func.get(key)
            if value and value not in ("-", " - "):
                items += [x.strip() for x in str(value).split(",") if x.strip()]
        for item_id in items:
            shops_of.setdefault(item_id, []).append(display_name(base, zh, uid))

    lines += ["## 7. 物品（有售价的）", "", "| id | 名称 | 金 | 木 | 库存上限 | 补货(s) | 等级 | 类别 | 出售商店 |", "|---|---|---|---|---|---|---|---|---|"]
    for uid, item in base["items"].items():
        raw = item.get("data") or {}
        gold = raw.get("goldcost")
        if gold in (None, "-", " - ", 0, "0"):
            continue
        shops = "、".join(dict.fromkeys(shops_of.get(uid, []))) or "—"
        lines.append(
            f"| `{uid}` | {display_name(base, zh, uid, kind='items')} | {clean(gold)} | {clean(raw.get('lumbercost'))} | "
            f"{clean(raw.get('stockMax'))} | {clean(raw.get('stockRegen'))} | {clean(raw.get('Level'))} | {clean(raw.get('class'))} | {shops} |"
        )
    lines.append("")

    # 中立可购买单位（地精实验室 Sellunits）
    lines += ["## 8. 中立可购买单位（地精实验室 `Sellunits`）", "",
              "| id | 名称 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 伤害 | 射程 | 攻速(s) | 移速 | 库存上限 | 补货(s) | 起始(s) |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for uid, ent in base["units"].items():
        func = ent.get("func") or {}
        sold = str(func.get("Sellunits") or "")
        if "ngir" not in sold and uid not in ("ngsp", "nzep", "ngir"):
            continue
        if uid in ("ngsp", "nzep", "ngir"):
            raw = ent.get("balance") or {}
            lines.append(
                f"| `{uid}` | {display_name(base, zh, uid)} | {clean(stat(ent, 'goldcost'))} | {clean(stat(ent, 'lumbercost'))} | "
                f"{clean(stat(ent, 'fused'))} | {clean(stat(ent, 'bldtm'))} | {clean(stat(ent, 'HP'))} | {clean(stat(ent, 'def'))} | "
                f"{clean(stat(ent, 'defType'))} | {clean(stat(ent, 'mindmg1'))}-{clean(stat(ent, 'maxdmg1'))} | {clean(stat(ent, 'rangeN1'))} | "
                f"{clean(stat(ent, 'cool1'))} | {clean(stat(ent, 'spd'))} | {clean(raw.get('stockMax'))} | {clean(raw.get('stockRegen'))} | {clean(raw.get('stockStart'))} |"
            )
    lines.append("")

    # 人口与维护费
    lines += ["## 9. 人口与维护费", "", "### 9.1 提供口粮的建筑（数据）", "",
              "| id | 名称 | 族 | 金 | 木 | 建造(s) | 提供口粮 |", "|---|---|---|---|---|---|---|"]
    race_prefix = {"h": "人类", "o": "兽族", "u": "亡灵", "e": "暗夜"}
    for uid, ent in sorted(base["units"].items()):
        fp = str(ent.get("stats", {}).get("foodProvided") or "").strip()
        if not fp.isdigit() or int(fp) <= 0:
            continue
        race = race_prefix.get(uid[0].lower())
        if not race:
            continue
        lines.append(
            f"| `{uid}` | {display_name(base, zh, uid)} | {race} | {clean(stat(ent, 'goldcost'))} | {clean(stat(ent, 'lumbercost'))} | "
            f"{clean(stat(ent, 'buildTime'))} | +{fp} |"
        )
    lines += [
        "",
        "### 9.2 维护费（upkeep）规则",
        "",
        "> 手册值：维护费是**引擎常量**，不在 SLK 数据里，无法用游戏数据核对。",
        "",
        "| 当前口粮 | 档位 | 金币税率 | 实际到手 |",
        "|---|---|---|---|",
        "| 0-50 | 无维护费 | 0% | 100% |",
        "| 51-80 | 低维护费 | 30% | 70% |",
        "| 81-100 | 高维护费 | 60% | 40% |",
        "",
        "- 税只扣**金币收入**（采金、击杀野怪、卖物品等），不扣木材。",
        "- 农民交一趟 10 金：51-80 口粮时到手 7 金，81-100 口粮时到手 4 金。",
        "- 3.0 起兽族要塞 `ostr` 的口粮由 10 改为 11（版本差异见下一节）。",
        "",
        "### 9.3 复盘口径",
        "",
        "- 录像里**没有阵亡事件**，所以「累计单位口粮」只会偏高（1.27 语料 3,204 个玩家样本里有 2,631 人累计口粮超过口粮上限）。",
        "- 判断「是不是刻意控人口」要看**口粮上限曲线**（人口建筑订单累加），它才是玩家的主动决策。",
        "",
    ]

    lines += ["## 10. 其他版本相对 1.27 的差异", ""]
    for version in OTHERS:
        if (DATA / version / "war3-data.json").exists():
            lines += diff_section(base, load(version), version)

    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"已写入 {OUT}（{len(lines)} 行）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
