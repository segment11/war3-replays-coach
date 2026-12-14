/**
 * 数据模型体检（base data model audit）。
 *
 * 用法:
 *   node --import tsx scripts/check-data-model.mts [scan.json ...]
 *   不给参数时读 corpus/scan.json（没有就跳过语料部分）
 *
 * 检查三件事:
 *   1. 语料里出现过的每个事件 id：有没有中文名、官方游戏数据里有没有、类型是否对得上
 *   2. TS 模型字段覆盖：ReplayMeta / PlayerInfo / HeroInfo / KeyMetrics 的字段是否都真的被填
 *   3. corpus/war3-data/<版本>/war3-data.json 的不变量：单位必有 id/name/race/stats；
 *      stats 的友好别名与原始列一致；src/war3data.ts 用到的 id 在官方数据里存在且类型正确
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { keyMetrics } from "../src/metrics.js";
import { hasZhName, nameOf } from "../src/ids.js";
import { loadReplay } from "../src/replay.js";

const argv = process.argv.slice(2);
const scanPaths = argv.length ? argv : ["corpus/scan.json"].filter((p) => existsSync(p));
const DATA_ROOT = "corpus/war3-data";

interface ScanRow {
  file: string;
  ok: boolean;
  version?: string;
}

const official = new Map<string, { units: Set<string>; abilities: Set<string>; upgrades: Set<string>; items: Set<string> }>();
if (existsSync(DATA_ROOT)) {
  for (const version of readdirSync(DATA_ROOT)) {
    const path = join(DATA_ROOT, version, "war3-data.json");
    if (!existsSync(path)) continue;
    const data = JSON.parse(readFileSync(path, "utf8")) as Record<string, Record<string, unknown>>;
    official.set(version, {
      units: new Set(Object.keys(data.units ?? {})),
      abilities: new Set(Object.keys(data.abilities ?? {})),
      upgrades: new Set(Object.keys(data.upgrades ?? {})),
      items: new Set(Object.keys(data.items ?? {})),
    });
  }
}
/** 我们自己造的伪 id（事件名在 replay.ts 里硬编码），官方数据里本来就没有 */
const SYNTHETIC_IDS = new Set(["item_give", "item_ground", "revive_cancel", "chat", "leave"]);

const OFFICIAL_KIND: Record<string, string> = {
  unit: "units",
  building: "units",
  hero: "units",
  upgrade: "upgrades",
  item: "items",
  hero_skill: "abilities",
};

// ---------- 1. 语料事件 id ----------
const seen = new Map<string, { kinds: Set<string>; count: number; sample: string }>();
let replays = 0;
for (const scanPath of scanPaths) {
  const rows = JSON.parse(readFileSync(scanPath, "utf8")) as ScanRow[];
  for (const row of rows) {
    if (!row.ok) continue;
    let replay;
    try {
      replay = await loadReplay(row.file);
    } catch {
      continue;
    }
    replays += 1;
    for (const event of replay.events) {
      if (!event.id || event.kind === "chat" || event.kind === "leave") continue;
      const entry = seen.get(event.id) ?? { kinds: new Set<string>(), count: 0, sample: row.file };
      entry.kinds.add(event.kind);
      entry.count += 1;
      seen.set(event.id, entry);
    }
  }
}

console.log(`语料 ${replays} 局，出现 ${seen.size} 个不同事件 id`);
if (seen.size) {
  const noZh: string[] = [];
  const unknownOfficial: string[] = [];
  const kindMismatch: string[] = [];
  for (const [id, entry] of [...seen].sort((a, b) => b[1].count - a[1].count)) {
    if (SYNTHETIC_IDS.has(id)) continue;
    if (!hasZhName(id)) noZh.push(`${id}(${nameOf(id)})×${entry.count}`);
    const base = [...official.values()][official.size - 1];
    if (base) {
      const inAny = base.units.has(id) || base.abilities.has(id) || base.upgrades.has(id) || base.items.has(id);
      if (!inAny) unknownOfficial.push(`${id}(${nameOf(id)})×${entry.count}`);
      for (const kind of entry.kinds) {
        const expected = OFFICIAL_KIND[kind];
        if (!expected) continue;
        const has = (base as unknown as Record<string, Set<string>>)[expected].has(id);
        if (!has && inAny) {
          const actual = base.units.has(id) ? "units" : base.abilities.has(id) ? "abilities" : base.upgrades.has(id) ? "upgrades" : "items";
          kindMismatch.push(`${id} 我们判 ${kind}，官方是 ${actual}`);
        }
      }
    }
  }
  console.log(`  没有中文名（回退英文）: ${noZh.length}`);
  for (const line of noZh.slice(0, 25)) console.log(`    ${line}`);
  console.log(`  官方数据里没有: ${unknownOfficial.length}`);
  for (const line of unknownOfficial.slice(0, 25)) console.log(`    ${line}`);
  console.log(`  类型不一致: ${kindMismatch.length}`);
  for (const line of kindMismatch.slice(0, 25)) console.log(`    ${line}`);
}

// ---------- 2. TS 模型字段覆盖 ----------
const interfaceKeys = (source: string, name: string): string[] => {
  const text = readFileSync(source, "utf8");
  const start = text.indexOf(`export interface ${name} {`);
  if (start < 0) return [];
  const end = text.indexOf("\n}", start);
  const body = text.slice(start, end);
  const keys: string[] = [];
  for (const line of body.split("\n")) {
    const match = /^\s*([A-Za-z0-9_]+)(\?)?:/.exec(line);
    if (match) keys.push(match[2] ? `${match[1]}?` : match[1]);
  }
  return keys;
};

const samplePath = scanPaths.length ? (JSON.parse(readFileSync(scanPaths[0]!, "utf8")) as ScanRow[]).find((r) => r.ok)?.file : undefined;
if (samplePath) {
  const replay = await loadReplay(samplePath);
  const me = replay.players[0]!;
  const metrics = keyMetrics(replay, me);
  const check = (label: string, expected: string[], actual: Record<string, unknown>): void => {
    const missing = expected.filter((key) => !key.endsWith("?") && !(key in actual));
    const extra = Object.keys(actual).filter((key) => !expected.includes(key) && !expected.includes(`${key}?`));
    console.log(`  ${label}: 期望 ${expected.length} 个字段，缺失 ${missing.length}，多余 ${extra.length}`);
    if (missing.length) console.log(`    缺失: ${missing.join(", ")}`);
    if (extra.length) console.log(`    多余: ${extra.join(", ")}`);
  };
  console.log("\nTS 模型字段覆盖（用第一局抽样）:");
  check("ReplayMeta", interfaceKeys("src/types.ts", "ReplayMeta"), replay.meta as unknown as Record<string, unknown>);
  check("PlayerInfo", interfaceKeys("src/types.ts", "PlayerInfo"), me as unknown as Record<string, unknown>);
  const hero = me.heroes[0];
  if (hero) check("HeroInfo", interfaceKeys("src/types.ts", "HeroInfo"), hero as unknown as Record<string, unknown>);
  check("KeyMetrics", interfaceKeys("src/metrics.ts", "KeyMetrics"), metrics as unknown as Record<string, unknown>);
}

// ---------- 3. war3-data.json 不变量 ----------
const ALIASES: Record<string, string> = {
  HP: "hp",
  realHP: "hpReal",
  def: "armor",
  defType: "armorType",
  spd: "speed",
  bldtm: "buildTime",
  reptm: "repairTime",
  fused: "foodCost",
  fmade: "foodProvided",
  regenHP: "hpRegen",
  regenMana: "manaRegen",
  cool1: "attackCooldown",
  rangeN1: "attackRange",
  avgdmg1: "avgDamage",
  mindmg1: "minDamage",
  maxdmg1: "maxDamage",
  atkType1: "attackType",
  weapTp1: "weaponType",
  targs1: "targets",
};

console.log("\nwar3-data.json 不变量:");
for (const version of official.keys()) {
  const data = JSON.parse(readFileSync(join(DATA_ROOT, version, "war3-data.json"), "utf8")) as {
    units: Record<string, { id?: string; name?: string; race?: string; stats?: Record<string, unknown> }>;
  };
  const units = Object.entries(data.units);
  const noName = units.filter(([, u]) => !u.name).length;
  const noRace = units.filter(([, u]) => !u.race).length;
  const noStats = units.filter(([, u]) => !u.stats).length;
  const badAlias: string[] = [];
  for (const [id, unit] of units) {
    const stats = unit.stats ?? {};
    for (const [raw, alias] of Object.entries(ALIASES)) {
      if (raw in stats && stats[alias] !== stats[raw]) badAlias.push(`${id}.${raw}→${alias}`);
    }
  }
  console.log(
    `  ${version}: 单位 ${units.length} | 缺 name ${noName} | 缺 race ${noRace} | 缺 stats ${noStats} | 别名不一致 ${badAlias.length}`,
  );
  if (badAlias.length) console.log(`    ${badAlias.slice(0, 5).join(", ")}`);
}

// src/war3data.ts 的集合在每个版本里是否都存在且类型正确
const war3data = readFileSync("src/war3data.ts", "utf8");
const EXPECTED_KIND: Record<string, string> = {
  TIER2_IDS: "units",
  TIER3_IDS: "units",
  BASE_IDS: "units",
  PRODUCTION_IDS: "units",
  SUPPLY_IDS: "units",
  TOWER_IDS: "units",
  ZIGGURAT_IDS: "units",
  ALTAR_IDS: "units",
  SHOP_IDS: "units",
  TECH_BUILDING_IDS: "units",
  WORKER_IDS: "units",
  KEY_UNIT_IDS: "units",
  NE_TECH_UNIT_IDS: "units",
  NE_COMBAT_UPGRADE_IDS: "upgrades",
};
console.log("\nsrc/war3data.ts 集合 vs 官方数据:");
for (const [setName, kind] of Object.entries(EXPECTED_KIND)) {
  const match = new RegExp(`export const ${setName} = new Set\\(\\[([^\\]]*)\\]\\)`).exec(war3data);
  if (!match) continue;
  const ids = [...match[1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
  const problems: string[] = [];
  for (const version of official.keys()) {
    const base = official.get(version)!;
    const set = (base as unknown as Record<string, Set<string>>)[kind]!;
    for (const id of ids) {
      if (!set.has(id)) {
        const elsewhere = ["units", "abilities", "upgrades", "items"].find((k) => (base as unknown as Record<string, Set<string>>)[k]!.has(id));
        problems.push(`${version}:${id}${elsewhere ? `(在 ${elsewhere})` : "(不存在)"}`);
      }
    }
  }
  console.log(`  ${setName.padEnd(24)} ${String(ids.length).padStart(3)} 个 | 问题 ${problems.length}${problems.length ? ` -> ${problems.slice(0, 4).join(", ")}` : ""}`);
}
