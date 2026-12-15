/**
 * 把目录里的 .w3g 解析后写入本地 SQLite（默认 data/coach.db）。
 *
 * 用法：
 *   node --import tsx scripts/ingest-db.mts [路径...] [--db data/coach.db] [--race N] [--no-gates] [--limit N]
 *
 * - 路径可以是目录或单个文件，默认扫 corpus/
 * - 每个录像写一行 replays（sha1 / 内容指纹 / 地图 / 版本 / 时长 / matchup / 双方 / 胜负 / 关键 timing）
 * - 「我方」优先取 --race（默认暗夜 N）的玩家，没有该种族就取第一个玩家
 * - 暗夜 1v1 额外写 gate_results（门槛判定结果，重复跑会覆盖）
 * - 解析失败的跳过并计数；解析不完整的照常入库但 result = unreliable（不进画像）
 * - 不动 sessions / questions / turns（历史复盘记录）
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { openDb, upsertReplay, logGateResults, defaultDbPath } from "../src/db.js";
import { evaluateGates } from "../src/gates.js";
import { hasUnreliableData, isOneVsOne, loadReplay } from "../src/replay.js";

const argv = process.argv.slice(2);
const flags: Record<string, string | boolean> = {};
const positional: string[] = [];
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i]!;
  if (arg.startsWith("--")) {
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) flags[key] = true;
    else {
      flags[key] = next;
      i++;
    }
  } else positional.push(arg);
}

const dbPath = typeof flags.db === "string" ? flags.db : defaultDbPath();
const preferRace = (typeof flags.race === "string" ? flags.race : "N").toUpperCase();
const withGates = flags["no-gates"] !== true;
const limit = typeof flags.limit === "string" ? Number(flags.limit) : 0;
const roots = positional.length ? positional : ["corpus"];

function collect(path: string, out: string[]): void {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    console.error(`跳过不存在的路径: ${path}`);
    return;
  }
  if (stat.isFile()) {
    if (path.toLowerCase().endsWith(".w3g")) out.push(path);
    return;
  }
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    collect(join(path, entry.name), out);
  }
}

const files: string[] = [];
for (const root of roots) collect(root, files);
files.sort();
const targets = limit > 0 ? files.slice(0, limit) : files;
console.log(`扫描 ${roots.join(", ")} → ${targets.length} 个 .w3g（库: ${dbPath}）`);

const db = await openDb(dbPath);
const countRows = (): number => Number((db.prepare("SELECT COUNT(*) AS n FROM replays").get() as { n: number }).n);
const before = countRows();

let parsed = 0;
let failed = 0;
let unreliable = 0;
let oneVsOne = 0;
let gatesLogged = 0;
const byMatchup: Record<string, number> = {};
const byResult: Record<string, number> = {};
const failures: { file: string; reason: string }[] = [];
const started = Date.now();

for (const [index, file] of targets.entries()) {
  let replay;
  try {
    replay = await loadReplay(file);
  } catch (error) {
    failed++;
    failures.push({ file, reason: error instanceof Error ? error.message : String(error) });
    continue;
  }
  parsed++;
  const me = replay.players.find((p) => p.race === preferRace) ?? replay.players[0];
  if (!me) {
    failed++;
    failures.push({ file, reason: "录像里没有玩家" });
    continue;
  }
  if (hasUnreliableData(replay)) unreliable++;
  if (isOneVsOne(replay)) oneVsOne++;
  const replayId = upsertReplay(db, file, replay, me);
  if (withGates && me.race === "N" && isOneVsOne(replay)) {
    logGateResults(db, replayId, evaluateGates(replay, me, false));
    gatesLogged++;
  }
  const matchup = replay.meta.matchup ?? "unknown";
  byMatchup[matchup] = (byMatchup[matchup] ?? 0) + 1;
  const result = hasUnreliableData(replay) ? "unreliable" : replay.meta.winningTeam < 0 ? "unknown" : replay.meta.winningTeam === me.team ? "win" : "loss";
  byResult[result] = (byResult[result] ?? 0) + 1;

  if ((index + 1) % 200 === 0) {
    const elapsed = (Date.now() - started) / 1000;
    console.log(`  ${index + 1}/${targets.length} 已解析 ${parsed}，失败 ${failed}，用时 ${elapsed.toFixed(0)}s`);
  }
}

const after = countRows();
const inserted = after - before;
const updated = parsed - inserted;
console.log(`\n完成：解析成功 ${parsed}，失败 ${failed}，其中解析不完整 ${unreliable}，1v1 ${oneVsOne}`);
console.log(`入库：新增 ${inserted} 行，更新 ${updated} 行（按 sha1 / 指纹去重），门槛结果 ${gatesLogged} 局`);
console.log(`胜负（按「我方」视角）: ${Object.entries(byResult).map(([k, v]) => `${k} ${v}`).join("，")}`);
const topMatchups = Object.entries(byMatchup).sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log(`对局组合 top: ${topMatchups.map(([k, v]) => `${k} ${v}`).join("，")}`);
if (failures.length) {
  console.log(`\n解析失败（前 10 条）:`);
  for (const f of failures.slice(0, 10)) console.log(`  ${f.file}: ${f.reason}`);
}
console.log(`\n当前库内 replays 共 ${after} 行；sessions / questions / turns 未改动`);
db.close();
