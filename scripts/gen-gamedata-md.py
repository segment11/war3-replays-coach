#!/usr/bin/env python3
"""用 corpus/war3-data/ 的官方游戏数据生成数值速查，并回写 knowledge.md 的生成块。

用法:
    python3 scripts/gen-gamedata-md.py

输出:
    reference/gamedata.md                        完整表（暗夜科技树 / 单位数值 / 科技 / 对手前置 / 跨版本变化）
    reference/knowledge.md 里 <!-- BEGIN GENERATED: gamedata --> 之间的紧凑摘要（注入 prompt）

数据来源: scripts/fetch-war3-data.py + scripts/war3-data-to-json.py 的产物。
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "corpus/war3-data"
OUT = ROOT / "reference/gamedata.md"
KNOWLEDGE = ROOT / "reference/knowledge.md"
VERSIONS = ["1.24.4", "1.27.1", "1.30.4", "1.32.8", "3.0"]
BASE = "1.24.4"  # 1.24–1.28 是同一平衡环境，1.24.4 有 zhCN 名称，用它当基准
MODERN = "3.0"  # 用来看「相对基准变了什么」

BEGIN = "<!-- BEGIN GENERATED: gamedata -->"
END = "<!-- END GENERATED: gamedata -->"
SECTION_TITLE = "## [prompt] 各族数值速查（自动生成）"

NE_UNITS = [
    "ewsp", "earc", "esen", "edry", "edoc", "edot", "ehip", "efdr", "echm", "emtg", "ebal",
    "etol", "etoa", "etoe", "eate", "edob", "eaom", "eaoe", "eaow", "edos", "eden", "emow", "etrp",
]
NE_HEROES = ["Edem", "Ekee", "Emoo", "Ewar"]
NE_UPGRADES = [
    "Resm", "Rema", "Rerh", "Reib", "Remk", "Remg", "Resi", "Redc", "Redt", "Reeb", "Reec",
    "Rehs", "Rers", "Repb", "Recb", "Reht", "Reuv", "Rews", "Resc", "Renb",
]
# 注入 prompt 的精简清单（对手关键建筑/单位 + 暗夜关键建筑）
COMPACT_OPPONENT = {
    "人族": ["hbar", "hbla", "hars", "harm", "hgra", "hrif", "hmpr", "hsor", "hspt", "hkni", "hgry", "hdhw", "hmtm"],
    "兽族": ["obar", "ofor", "osld", "otto", "obea", "ogru", "ohun", "orai", "oshm", "ospw", "okod", "ocat", "owyv", "otbr", "otau"],
    "不死": ["ugrv", "utom", "uslh", "ugho", "ucry", "uobs", "ubsp", "uabo", "uban", "unec", "ufro", "ugar", "umtw"],
}
COMPACT_NE_BUILDINGS = ["eate", "emow", "eaom", "edob", "eaoe", "eaow", "edos", "etrp", "eden"]
TIER_CHAIN = {
    "人族": ["htow", "hkee", "hcas"],
    "兽族": ["ogre", "ostr", "ofrt"],
    "不死": ["unpl", "unp1", "unp2"],
    "暗夜": ["etol", "etoa", "etoe"],
}

OPPONENT_KEY = [
    "hkee", "hcas", "ostr", "ofrt", "unp1", "unp2",
    "hrif", "hmpr", "hsor", "hspt", "hkni", "hmtm", "hgry", "hdhw",
    "orai", "okod", "otau", "oshm", "ospw", "ospm", "ocat", "owyv", "otbr",
    "ucry", "uobs", "ubsp", "uabo", "umtw", "uban", "ufro", "unec", "ugar",
]


def tool_names() -> dict[str, str]:
    """src/ids.ts 的中文名覆盖表，保证 prompt 里的名字和 dump 输出一致。"""
    text = (ROOT / "src/ids.ts").read_text(encoding="utf-8")
    start = text.find("const ZH: Mapping = {")
    end = text.find("\n};", start)
    if start < 0 or end < 0:
        return {}
    return dict(re.findall(r'^\s*([A-Za-z0-9_]{1,8}):\s*"([^"]*)"', text[start:end], re.M))


def load() -> dict[str, dict]:
    out: dict[str, dict] = {}
    for version in VERSIONS:
        path = DATA / version / "war3-data.json"
        if path.exists():
            out[version] = json.loads(path.read_text(encoding="utf-8"))
    if not out:
        raise SystemExit("找不到 corpus/war3-data/*/war3-data.json，先跑 fetch-war3-data.py + war3-data-to-json.py")
    return out


def entity(data: dict, uid: str) -> dict | None:
    for kind in ("units", "abilities", "upgrades", "items"):
        if uid in data.get(kind, {}):
            return {"kind": kind, **data[kind][uid]}
    return None


def has_func(data: dict) -> bool:
    return any(
        entity_data.get("func")
        for kind in ("units", "abilities", "upgrades", "items")
        for entity_data in data.get(kind, {}).values()
    )


def requires(data: dict, uid: str) -> str:
    """只写 id，名字在数值表里查；没有 func 数据的版本标 n/a。"""
    if not has_func(data):
        return "n/a（该版本数据源无 func）"
    ent = entity(data, uid)
    if not ent:
        return "—"
    req = (ent.get("func") or {}).get("Requires")
    if not req:
        return "（无）"
    return ", ".join(part.strip() for part in str(req).split(",") if part.strip())


def stat(data: dict, uid: str, key: str):
    ent = entity(data, uid)
    if not ent:
        return None
    stats = ent.get("stats") or {}
    if key in stats:
        return stats[key]
    return (ent.get("data") or {}).get(key)


def fmt(value) -> str:
    if value is None:
        return "—"
    if isinstance(value, str) and value.strip() in ("", "-", " - "):
        return "—"
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def name_of(data: dict, uid: str) -> str:
    ent = entity(data, uid)
    return ent["name"] if ent else uid


def main() -> int:
    data = load()
    versions = [v for v in VERSIONS if v in data]
    base = BASE if BASE in data else versions[0]
    modern = MODERN if MODERN in data else versions[-1]

    lines: list[str] = [
        "# 游戏数据速查（自动生成）",
        "",
        "由 `scripts/gen-gamedata-md.py` 生成，数据来自原版 SLK（`corpus/war3-data/<版本>/war3-data.json`）。",
        f"可用版本：{' / '.join(versions)}；数值表以 **{base}（= 1.27 经典基准，1.24–1.28 同一平衡环境）** 为准，其余版本只标差异。",
        "id 是 FourCC；前置写的是 `*func.txt` 里的 `Requires`。",
        "",
        "## 1. 暗夜科技前置（各版本）",
        "",
        "| 实体 | 类型 | " + " | ".join(versions) + " |",
        "|---|---|" + "---|" * len(versions),
    ]
    for uid in NE_UNITS + NE_UPGRADES:
        ent = entity(data[base], uid)
        if not ent:
            continue
        kind = {"units": "建筑/单位", "upgrades": "科技"}.get(ent["kind"], ent["kind"])
        cells = [requires(data[v], uid) for v in versions]
        lines.append(f"| `{uid}` {ent['name']} | {kind} | " + " | ".join(cells) + " |")

    lines += [
        "",
        f"## 2. 暗夜单位 / 建筑数值（{base} = 1.27 基准）",
        "",
        "| id | 名称 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 伤害 | 射程 | 攻速(s) | 移速 | 与其他版本的差异 |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for uid in NE_UNITS + NE_HEROES:
        ent = entity(data[base], uid)
        if not ent:
            continue
        dmg = f"{fmt(stat(data[base], uid, 'minDamage'))}-{fmt(stat(data[base], uid, 'maxDamage'))}"
        diffs = []
        for version in versions:
            if version == base:
                continue
            for key, label in (("goldcost", "金"), ("lumbercost", "木"), ("foodCost", "口粮"), ("buildTime", "建造"), ("hp", "HP"), ("armor", "护甲"), ("attackCooldown", "攻速")):
                a, b = stat(data[base], uid, key), stat(data[version], uid, key)
                if a != b and not (a is None and b is None):
                    diffs.append(f"{version} {label}{fmt(b)}")
        lines.append(
            f"| `{uid}` | {ent['name']} | {fmt(stat(data[base], uid, 'goldcost'))} | {fmt(stat(data[base], uid, 'lumbercost'))} | "
            f"{fmt(stat(data[base], uid, 'foodCost'))} | {fmt(stat(data[base], uid, 'buildTime'))} | {fmt(stat(data[base], uid, 'hp'))} | "
            f"{fmt(stat(data[base], uid, 'armor'))} | {dmg} | {fmt(stat(data[base], uid, 'attackRange'))} | "
            f"{fmt(stat(data[base], uid, 'attackCooldown'))} | {fmt(stat(data[base], uid, 'speed'))} | {'；'.join(diffs) or '—'} |"
        )

    lines += [
        "",
        f"## 3. 暗夜科技（{base} = 1.27 基准）",
        "",
        "| id | 名称 | 金 | 木 | 研究(s) | 等级 | 前置 |",
        "|---|---|---|---|---|---|---|",
    ]
    for uid in NE_UPGRADES:
        ent = entity(data[base], uid)
        if not ent:
            continue
        raw = ent.get("data") or {}
        lines.append(
            f"| `{uid}` | {ent['name']} | {fmt(raw.get('goldbase'))} | {fmt(raw.get('lumberbase'))} | "
            f"{fmt(raw.get('timebase'))} | {fmt(raw.get('maxlevel'))} | {requires(data[base], uid)} |"
        )

    lines += [
        "",
        f"## 4. 对手二本 / 三本与关键兵种前置（{base} = 1.27 基准）",
        "",
        "| id | 名称 | 前置 |",
        "|---|---|---|",
    ]
    for uid in OPPONENT_KEY:
        ent = entity(data[base], uid)
        if not ent:
            continue
        lines.append(f"| `{uid}` | {ent['name']} | {requires(data[base], uid)} |")

    # 跨版本变化（自动检出）
    changes: list[str] = []
    watch = NE_UNITS + NE_UPGRADES + OPPONENT_KEY
    fields = [("goldcost", "金"), ("lumbercost", "木"), ("foodCost", "口粮"), ("buildTime", "建造"), ("hp", "HP"), ("armor", "护甲"), ("attackCooldown", "攻速"), ("attackRange", "射程")]
    for uid in watch:
        ent = entity(data[base], uid)
        if not ent:
            continue
        for key, label in fields:
            values = {v: stat(data[v], uid, key) for v in versions}
            distinct = {json.dumps(x, ensure_ascii=False) for x in values.values()}
            if len(distinct) > 1:
                changes.append(
                    f"- `{uid}` {ent['name']} 的{label}: " + "，".join(f"{v}={fmt(values[v])}" for v in versions)
                )
    if "1.27.1" in data and base == "1.24.4":
        verify: list[str] = []
        for uid in NE_UNITS + NE_UPGRADES + OPPONENT_KEY:
            ent = entity(data["1.27.1"], uid)
            if not ent:
                continue
            for key, label in fields:
                a_val, b_val = stat(data[base], uid, key), stat(data["1.27.1"], uid, key)
                if a_val != b_val:
                    verify.append(f"- `{uid}` {name_of(data[base], uid)} 的{label}: {fmt(a_val)} → {fmt(b_val)}")
        lines += [
            "",
            "## 5. 核验：1.24.4 → 1.27.1（验证「1.24–1.28 无平衡改动」）",
            "",
            *(verify or ["（无差异）"]),
            "",
            "## 6. 自动检出的跨版本数值变化",
            "",
            *(changes or ["（无）"]),
            "",
        ]
    else:
        lines += ["", "## 5. 自动检出的跨版本数值变化", "", *(changes or ["（无）"]), ""]

    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"已写入 {OUT}（{len(lines)} 行）")

    # ---- knowledge.md 的紧凑摘要 ----
    summary: list[str] = [
        BEGIN,
        f"数值以 {base}（= 1.27 经典基准）为权威；暗夜完整表见 `reference/gamedata.md`，四族全表见 `reference/gamedata-full.md`。",
        "",
        "| 单位 | 金/木 | 口粮 | 建造 | HP |",
        "|---|---|---|---|---|",
    ]
    for uid in ["ewsp", "earc", "esen", "edry", "edoc", "edot", "ehip", "efdr", "echm", "emtg", "ebal"]:
        ent = entity(data[base], uid)
        if not ent:
            continue
        summary.append(
            f"| {ent['name']} | {fmt(stat(data[base], uid, 'goldcost'))}/{fmt(stat(data[base], uid, 'lumbercost'))} | "
            f"{fmt(stat(data[base], uid, 'foodCost'))} | {fmt(stat(data[base], uid, 'buildTime'))}s | {fmt(stat(data[base], uid, 'hp'))} |"
        )
    names = tool_names()

    def display(uid: str) -> str:
        return names.get(uid) or name_of(data[base], uid)

    def readable_requires(uid: str) -> str:
        raw = requires(data[base], uid)
        if raw in ("—", "（无）") or raw.startswith("n/a"):
            return raw
        return ", ".join(display(part.strip()) for part in raw.split(",") if part.strip())

    def compact_rows(label: str, ids: list[str]) -> list[str]:
        rows = [f"**{label}**", "", "| 名称 | 类型 | 金/木 | 口粮 | 建造 | 前置 |", "|---|---|---|---|---|---|"]
        for uid in ids:
            ent = entity(data[base], uid)
            if not ent:
                continue
            building = str(stat(data[base], uid, "isbldg")) == "1"
            rows.append(
                f"| {display(uid)} | {'建筑' if building else '单位'} | "
                f"{fmt(stat(data[base], uid, 'goldcost'))}/{fmt(stat(data[base], uid, 'lumbercost'))} | "
                f"{'—' if building else fmt(stat(data[base], uid, 'foodCost'))} | "
                f"{fmt(stat(data[base], uid, 'buildTime'))}s | {readable_requires(uid)} |"
            )
        rows.append("")
        return rows

    summary += ["", "**二本 / 三本升级**（推导：目标建筑造价 − 当前建筑造价；时间 = 目标建造时间）", "",
                "| 种族 | 升级 | 金 | 木 | 时间 |", "|---|---|---|---|---|"]
    for race, chain in TIER_CHAIN.items():
        for a, b in zip(chain, chain[1:]):
            sa, sb = stat(data[base], a, "goldcost"), stat(data[base], b, "goldcost")
            la, lb = stat(data[base], a, "lumbercost"), stat(data[base], b, "lumbercost")
            summary.append(
                f"| {race} | {display(a)} → {display(b)} | {fmt(sb - sa)} | {fmt(lb - la)} | {fmt(stat(data[base], b, 'buildTime'))}s |"
            )
    summary.append("")
    for race, ids in COMPACT_OPPONENT.items():
        summary += compact_rows(f"对手 {race} 关键建筑 / 单位", ids)
    summary += compact_rows("暗夜关键建筑", COMPACT_NE_BUILDINGS)

    summary += [
        "",
        f"科技前置（{base}）：",
        f"- 奇美拉栖木：{readable_requires('edos')}；知识古树：{readable_requires('eaoe')}；风之古树：{readable_requires('eaow')}",
        f"- 升级月刃：{readable_requires('Remg')}；哨兵：{readable_requires('Resc')}；守护古树：{readable_requires('etrp')}",
    ]
    def readable_in(version: str, uid: str) -> str:
        raw = requires(data[version], uid)
        if raw in ("—", "（无）") or raw.startswith("n/a"):
            return raw
        return ", ".join(display(part.strip()) for part in raw.split(",") if part.strip())

    diffs = []
    for uid in ("edos", "Remg", "Resc", "Reht", "Reuv"):
        base_req, modern_req = requires(data[base], uid), requires(data[modern], uid)
        if base_req != modern_req and "n/a" not in modern_req:
            diffs.append(f"- {display(uid)}：1.27 基准需要 {readable_in(base, uid)} → {modern} 需要 {readable_in(modern, uid)}")
    if diffs:
        summary += ["", f"相对 1.27 基准的前置变化（{modern}）：", *diffs]
    summary.append(END)
    block = "\n".join(summary)

    text = KNOWLEDGE.read_text(encoding="utf-8")
    if BEGIN in text and END in text:
        start = text.index(BEGIN)
        end = text.index(END) + len(END)
        text = text[:start] + block + text[end:]
        print("knowledge.md 生成块已更新")
    else:
        anchor = "## [review] 暗夜 1v1 门槛清单（定义与证据）"
        if anchor not in text:
            raise SystemExit("knowledge.md 里找不到插入锚点，请手动放生成块")
        section = f"{SECTION_TITLE}\n\n{block}\n\n"
        text = text.replace(anchor, section + anchor, 1)
        print("knowledge.md 已插入生成块")
    KNOWLEDGE.write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
