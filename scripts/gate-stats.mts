/**
 * 统计某个种族（默认暗夜 N）1v1 对局的门槛分布与关键 timing —— 门槛重校用。
 *
 * 用法:
 *   node --import tsx scripts/scan-replays.mts              # 先生成 corpus/scan.json
 *   node --import tsx scripts/gate-stats.mts
 *   node --import tsx scripts/gate-stats.mts --scan corpus/scan.json --race N --out corpus/gate-stats.json
 *
 * 排除规则与 src/gates.ts 一致：解析失败、解析不完整、非 1v1、指纹重复、没有该种族玩家。
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildDump } from "../src/dump.js";
import type { GateResult } from "../src/gates.js";
import type { KeyMetrics } from "../src/metrics.js";
import { loadReplay } from "../src/replay.js";
import { TOWER_IDS, expansionOrders } from "../src/war3data.js";

const argv = process.argv.slice(2);
const flag = (name: string, fallback: string): string => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 && argv[index + 1] ? argv[index + 1]! : fallback;
};
const scanFile = flag("scan", "corpus/scan.json");
const race = flag("race", "N").toUpperCase();
const outFile = flag("out", "corpus/gate-stats.json");

interface ScanRow {
  file: string;
  ok: boolean;
  oneVsOne?: boolean;
  unreliable?: boolean;
  fingerprint?: string;
}

interface GameRow {
  file: string;
  version: string;
  minutes: number;
  result: string;
  me: string;
  opponents: string[];
  gates: GateResult[];
  metrics: KeyMetrics;
  altarMs?: number;
  heroGapMs?: number;
  expansionsWithTower: number;
  expansionsWithoutTower: number;
}

const median = (values: number[]): number | undefined => {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1]! + sorted[mid]!) / 2) : sorted[mid]!;
};
const fmt = (ms: number | undefined): string => {
  if (ms === undefined) return "—";
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const scan = JSON.parse(readFileSync(scanFile, "utf8")) as ScanRow[];
const seen = new Set<string>();
const skipped: { file: string; reason: string }[] = [];
const games: GameRow[] = [];

for (const row of scan) {
  const skip = (reason: string): void => {
    skipped.push({ file: row.file, reason });
  };
  if (!row.ok) {
    skip("解析失败");
    continue;
  }
  if (row.unreliable) {
    skip("解析不完整");
    continue;
  }
  if (!row.oneVsOne) {
    skip("非 1v1");
    continue;
  }
  if (row.fingerprint) {
    if (seen.has(row.fingerprint)) {
      skip("重复对局（指纹相同）");
      continue;
    }
    seen.add(row.fingerprint);
  }

  const replay = await loadReplay(row.file);
  const me = replay.players.find((p) => p.race === race);
  if (!me) {
    skip(`没有 ${race} 玩家`);
    continue;
  }
  const dump = buildDump(replay, me, false);
  const mine = replay.events.filter((e) => e.playerId === me.id);
  const altarMs = mine.find((e) => e.kind === "building" && e.id === "eate")?.ms;
  const heroSummonMs = dump.me.metrics.heroSummonMs;

  let withTower = 0;
  let withoutTower = 0;
  for (const expansion of expansionOrders(mine, me.id)) {
    const tower = mine.find(
      (e) => e.kind === "building" && TOWER_IDS.has(e.id) && e.ms <= expansion.ms + 60_000,
    );
    if (tower) withTower += 1;
    else withoutTower += 1;
  }

  games.push({
    file: row.file,
    version: replay.meta.version,
    minutes: +(replay.meta.durationMs / 60000).toFixed(1),
    result: dump.result,
    me: me.name,
    opponents: dump.opponents.map((o) => `${o.name}(${o.race})`),
    gates: dump.gates,
    metrics: dump.me.metrics,
    altarMs,
    heroGapMs: altarMs !== undefined && heroSummonMs !== undefined ? heroSummonMs - altarMs : undefined,
    expansionsWithTower: withTower,
    expansionsWithoutTower: withoutTower,
  });
}

const gateCounts = new Map<string, Record<string, number>>();
for (const game of games) {
  for (const gate of game.gates) {
    const counts = gateCounts.get(gate.gate) ?? {};
    counts[gate.status] = (counts[gate.status] ?? 0) + 1;
    gateCounts.set(gate.gate, counts);
  }
}

const pick = (fn: (g: GameRow) => number | undefined): number[] =>
  games.map(fn).filter((v): v is number => v !== undefined);

const medians = {
  heroSummonMs: median(pick((g) => g.metrics.heroSummonMs)),
  secondHeroMs: median(pick((g) => g.metrics.secondHeroMs)),
  tier2Ms: median(pick((g) => g.metrics.tier2Ms)),
  firstTechUnitMs: median(pick((g) => g.metrics.firstTechUnitMs)),
  heroGapMs: median(pick((g) => g.heroGapMs)),
};
const counts = {
  heroSummon: pick((g) => g.metrics.heroSummonMs).length,
  secondHero: pick((g) => g.metrics.secondHeroMs).length,
  tier2: pick((g) => g.metrics.tier2Ms).length,
  firstTechUnit: pick((g) => g.metrics.firstTechUnitMs).length,
  heroGap: pick((g) => g.heroGapMs).length,
};
const gaps = pick((g) => g.heroGapMs);
const towers = games.reduce(
  (acc, g) => ({ with: acc.with + g.expansionsWithTower, without: acc.without + g.expansionsWithoutTower }),
  { with: 0, without: 0 },
);

console.log(`种族 ${race} | 纳入 ${games.length} 局 | 跳过 ${skipped.length} 个文件（读自 ${scanFile}）`);
const skipReasons = new Map<string, number>();
for (const item of skipped) skipReasons.set(item.reason, (skipReasons.get(item.reason) ?? 0) + 1);
for (const [reason, count] of [...skipReasons].sort((a, b) => b[1] - a[1])) console.log(`  跳过: ${reason} ×${count}`);

console.log("\n门槛分布（pass / warn / fail / na）:");
for (const gate of [...gateCounts.keys()].sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) {
  const c = gateCounts.get(gate)!;
  console.log(
    `  ${gate.padEnd(4)} ${String(c.pass ?? 0).padStart(3)} / ${String(c.warn ?? 0).padStart(3)} / ${String(c.fail ?? 0).padStart(3)} / ${String(c.na ?? 0).padStart(3)}`,
  );
}

console.log("\ntiming 中位数:");
console.log(`  英雄召唤 ${fmt(medians.heroSummonMs)}（${counts.heroSummon} 局）`);
console.log(`  祭坛→英雄 ${medians.heroGapMs === undefined ? "—" : `${Math.round(medians.heroGapMs / 1000)}s`}（${counts.heroGap} 局；最短 ${gaps.length ? Math.round(Math.min(...gaps) / 1000) : "—"}s，最长 ${gaps.length ? Math.round(Math.max(...gaps) / 1000) : "—"}s）`);
console.log(`  二本 ${fmt(medians.tier2Ms)}（${counts.tier2} 局）`);
console.log(`  首个科技兵 ${fmt(medians.firstTechUnitMs)}（${counts.firstTechUnit} 局）`);
console.log(`  第二英雄 ${fmt(medians.secondHeroMs)}（${counts.secondHero} 局）`);
console.log(`\n分矿处防御塔: 有塔 ${towers.with} 次 / 无塔 ${towers.without} 次`);

console.log("\n逐局:");
for (const game of [...games].sort((a, b) => b.minutes - a.minutes)) {
  const status = new Map(game.gates.map((g) => [g.gate, g.status]));
  const line = ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10"]
    .map((gate) => `${gate}:${(status.get(gate) ?? "-").slice(0, 4)}`)
    .join(" ");
  console.log(
    `  ${game.file.slice(-46).padEnd(46)} | ${game.version.padEnd(7)} | ${String(game.minutes).padStart(5)}m | ${game.result.padEnd(7)} | ${line}`,
  );
}

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify({ race, games, skipped, gateCounts: [...gateCounts], medians, counts, towers }, null, 1));
console.log(`\n已写入 ${outFile}`);
