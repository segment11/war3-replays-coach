/**
 * 全量扫描录像：解析成功 / 失败、解析告警、版本、对局人数、是否 1v1、指纹。
 *
 * 用法:
 *   node --import tsx scripts/scan-replays.mts                 # 默认扫 replays 和 corpus/replays
 *   node --import tsx scripts/scan-replays.mts /path/to/dir    # 指定目录
 *   node --import tsx scripts/scan-replays.mts --out corpus/scan.json
 *
 * 输出: corpus/scan.json（gate-stats.mts 读它）+ 终端摘要。
 */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { hasUnreliableData, isOneVsOne, loadReplay } from "../src/replay.js";

const argv = process.argv.slice(2);
const byMap = argv.includes("--by-map");
const outFlag = argv.indexOf("--out");
const outFile = outFlag >= 0 ? argv[outFlag + 1]! : "corpus/scan.json";
const dirs = argv.filter((arg, i) => !arg.startsWith("--") && !(outFlag >= 0 && i === outFlag + 1));
const targets = dirs.length ? dirs : ["replays", "corpus/replays"];

const files: string[] = [];
const walk = (dir: string): void => {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.toLowerCase().endsWith(".w3g")) files.push(full);
  }
};
for (const dir of targets) walk(dir);
files.sort();

interface ScanRow {
  file: string;
  ok: boolean;
  error?: string;
  version?: string;
  buildNumber?: number;
  map?: string;
  minutes?: number;
  matchup?: string;
  gameType?: string;
  players?: string[];
  heroes?: string[];
  events?: number;
  parseWarnings?: number;
  commandBlocks?: number;
  unreliable?: boolean;
  oneVsOne?: boolean;
  fingerprint?: string;
}

const rows: ScanRow[] = [];
for (const file of files) {
  try {
    const replay = await loadReplay(file);
    rows.push({
      file,
      ok: true,
      version: replay.meta.version,
      buildNumber: replay.meta.buildNumber,
      map: replay.meta.map,
      minutes: +(replay.meta.durationMs / 60000).toFixed(1),
      matchup: replay.meta.matchup,
      gameType: replay.meta.gameType,
      players: replay.players.map((p) => `${p.name}(${p.race})`),
      heroes: replay.players.map((p) => p.heroes.map((h) => h.name).join("/")),
      events: replay.events.length,
      parseWarnings: replay.meta.parseWarnings,
      commandBlocks: replay.meta.commandBlocks,
      unreliable: hasUnreliableData(replay),
      oneVsOne: isOneVsOne(replay),
      fingerprint: replay.meta.fingerprint,
    });
  } catch (error) {
    rows.push({ file, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(rows, null, 1));

const ok = rows.filter((r) => r.ok);
const failed = rows.filter((r) => !r.ok);
const unreliable = ok.filter((r) => r.unreliable);
const oneVsOne = ok.filter((r) => r.oneVsOne);

console.log(`扫描 ${rows.length} 个文件 -> ${outFile}`);
console.log(`  解析成功 ${ok.length} | 解析失败 ${failed.length} | 解析不完整 ${unreliable.length} | 1v1 ${oneVsOne.length}`);

const byVersion = new Map<string, number>();
for (const row of ok) byVersion.set(row.version ?? "?", (byVersion.get(row.version ?? "?") ?? 0) + 1);
console.log("\n版本分布:");
for (const [version, count] of [...byVersion].sort((a, b) => b[1] - a[1])) console.log(`  ${version}: ${count}`);

if (failed.length) {
  console.log("\n解析失败:");
  for (const row of failed) console.log(`  ${row.file}\n    ${row.error}`);
}
if (unreliable.length) {
  console.log("\n解析不完整（门槛整表不适用）:");
  for (const row of unreliable) {
    console.log(`  ${row.file} | 告警 ${row.parseWarnings} / 命令块 ${row.commandBlocks}`);
  }
}

if (byMap) {
  const byMapVersions = new Map<string, Map<string, number>>();
  for (const row of ok) {
    const map = row.map ?? "?";
    const versions = byMapVersions.get(map) ?? new Map<string, number>();
    versions.set(row.version ?? "?", (versions.get(row.version ?? "?") ?? 0) + 1);
    byMapVersions.set(map, versions);
  }
  const total = (versions: Map<string, number>): number => [...versions.values()].reduce((a, b) => a + b, 0);
  console.log("\n地图 × 版本:");
  for (const [map, versions] of [...byMapVersions].sort((a, b) => total(b[1]) - total(a[1]))) {
    console.log(`  ${map.padEnd(42)} ${[...versions].sort().map(([v, n]) => `${v}×${n}`).join(" ")}`);
  }
  if (ok.length <= 40) {
    console.log("\n逐个文件:");
    for (const row of ok) {
      console.log(
        `  ${row.version?.padEnd(8)} ${String(row.minutes).padStart(5)}min ${(row.map ?? "?").padEnd(30)} ${(row.players ?? []).join(" vs ")}  ${row.file.split("/").pop()}`,
      );
    }
  }
}
