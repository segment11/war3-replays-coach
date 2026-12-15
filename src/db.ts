import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { keyMetrics, median, type KeyMetrics } from "./metrics.js";
import { knowledgeFile } from "./knowledge.js";
import { hasUnreliableData } from "./replay.js";
import type { Question } from "./ask.js";
import type { PlayerInfo, Replay } from "./types.js";

export interface Db {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
    all: (...params: unknown[]) => unknown[];
    get: (...params: unknown[]) => unknown;
  };
  close: () => void;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS replays (
  id INTEGER PRIMARY KEY,
  sha1 TEXT NOT NULL UNIQUE,
  file TEXT NOT NULL,
  fingerprint TEXT,
  map TEXT,
  version TEXT,
  duration_ms INTEGER,
  matchup TEXT,
  me_name TEXT,
  me_race TEXT,
  me_apm INTEGER,
  opp_name TEXT,
  opp_race TEXT,
  opp_apm INTEGER,
  result TEXT,
  metrics TEXT,
  parsed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY,
  mode TEXT NOT NULL,
  replay_id INTEGER REFERENCES replays(id),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  provider TEXT,
  model TEXT,
  knowledge_hash TEXT
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  topic TEXT NOT NULL,
  text TEXT NOT NULL,
  assumption TEXT,
  answered INTEGER NOT NULL DEFAULT 0,
  answer TEXT
);
CREATE TABLE IF NOT EXISTS gate_results (
  id INTEGER PRIMARY KEY,
  replay_id INTEGER NOT NULL REFERENCES replays(id),
  gate TEXT NOT NULL,
  status TEXT NOT NULL,
  evidence TEXT
);
CREATE TABLE IF NOT EXISTS turns (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_replay ON sessions(replay_id);
CREATE INDEX IF NOT EXISTS idx_questions_session ON questions(session_id);
CREATE INDEX IF NOT EXISTS idx_gate_replay ON gate_results(replay_id);
CREATE INDEX IF NOT EXISTS idx_turns_session ON turns(session_id);
`;

export function defaultDbPath(): string {
  return process.env.COACH_DB ?? "data/coach.db";
}

export function sha1File(file: string): string {
  return createHash("sha1").update(readFileSync(file)).digest("hex");
}

export function knowledgeHash(): string {
  try {
    return createHash("sha1").update(readFileSync(knowledgeFile(), "utf8")).digest("hex").slice(0, 12);
  } catch {
    return "unknown";
  }
}

export async function openDb(dbPath = defaultDbPath()): Promise<Db> {
  // node:sqlite 目前是实验特性，加载时会打印警告；这里先接管 warning 输出，保持 CLI 干净
  process.removeAllListeners("warning");
  process.on("warning", () => undefined);
  const { DatabaseSync } = (await import("node:sqlite")) as { DatabaseSync: new (p: string) => Db };
  if (dbPath !== ":memory:") mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  // 老库补列：fingerprint 用于「同一局多个文件」去重
  const columns = db.prepare("PRAGMA table_info(replays)").all() as { name: string }[];
  if (!columns.some((c) => c.name === "fingerprint")) db.exec("ALTER TABLE replays ADD COLUMN fingerprint TEXT");
  // v5 起不再使用实时教练相关表
  db.exec("DROP TABLE IF EXISTS advice; DROP TABLE IF EXISTS scout_reports;");
  return db;
}

export function resetDb(db: Db): void {
  db.exec(
    "DELETE FROM turns; DELETE FROM questions; DELETE FROM gate_results; DELETE FROM sessions; DELETE FROM replays;",
  );
}

export interface ReplayRow {
  id: number;
  sha1: string;
  fingerprint: string | null;
  file: string;
  map: string | null;
  version: string | null;
  duration_ms: number | null;
  matchup: string | null;
  me_name: string | null;
  me_race: string | null;
  me_apm: number | null;
  opp_name: string | null;
  opp_race: string | null;
  opp_apm: number | null;
  result: string | null;
  metrics: string | null;
}

export function upsertReplay(db: Db, file: string, replay: Replay, me: PlayerInfo): number {
  const sha1 = sha1File(file);
  const opponent = replay.players.find((p) => p.team !== me.team);
  // 解析不完整的录像不进统计：result 记为 unreliable，computeStats 会跳过
  const result = hasUnreliableData(replay)
    ? "unreliable"
    : replay.meta.winningTeam === me.team
      ? "win"
      : replay.meta.winningTeam < 0
        ? "unknown"
        : "loss";
  const metrics: KeyMetrics = keyMetrics(replay, me);
  // 同一局可能有多个文件（改名 / 改校验和），按内容指纹去重，避免画像重复计数
  const existing = db
    .prepare("SELECT id FROM replays WHERE sha1 = ? OR fingerprint = ?")
    .get(sha1, replay.meta.fingerprint) as { id: number } | undefined;
  if (existing) {
    db.prepare(
      `UPDATE replays SET sha1=?, file=?, fingerprint=?, map=?, version=?, duration_ms=?, matchup=?, me_name=?, me_race=?, me_apm=?,
       opp_name=?, opp_race=?, opp_apm=?, result=?, metrics=?, parsed_at=? WHERE id=?`,
    ).run(
      sha1,
      file,
      replay.meta.fingerprint,
      replay.meta.map,
      replay.meta.version,
      replay.meta.durationMs,
      replay.meta.matchup,
      me.name,
      me.race,
      me.apm,
      opponent?.name ?? null,
      opponent?.race ?? null,
      opponent?.apm ?? null,
      result,
      JSON.stringify(metrics),
      new Date().toISOString(),
      existing.id,
    );
    return existing.id;
  }
  const info = db
    .prepare(
      `INSERT INTO replays (sha1, file, fingerprint, map, version, duration_ms, matchup, me_name, me_race, me_apm,
       opp_name, opp_race, opp_apm, result, metrics, parsed_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      sha1,
      file,
      replay.meta.fingerprint,
      replay.meta.map,
      replay.meta.version,
      replay.meta.durationMs,
      replay.meta.matchup,
      me.name,
      me.race,
      me.apm,
      opponent?.name ?? null,
      opponent?.race ?? null,
      opponent?.apm ?? null,
      result,
      JSON.stringify(metrics),
      new Date().toISOString(),
    );
  return Number(info.lastInsertRowid);
}

export interface SessionInfo {
  mode: "review" | "batch" | "ask";
  replayId?: number;
  provider?: string;
  model?: string;
}

export function startSession(db: Db, info: SessionInfo): number {
  const row = db
    .prepare(
      "INSERT INTO sessions (mode, replay_id, started_at, provider, model, knowledge_hash) VALUES (?,?,?,?,?,?)",
    )
    .run(
      info.mode,
      info.replayId ?? null,
      new Date().toISOString(),
      info.provider ?? process.env.LLM_PROVIDER ?? null,
      info.model ?? process.env.LLM_MODEL ?? null,
      knowledgeHash(),
    );
  return Number(row.lastInsertRowid);
}

export function endSession(db: Db, sessionId: number): void {
  db.prepare("UPDATE sessions SET ended_at = ? WHERE id = ?").run(new Date().toISOString(), sessionId);
}

export function logQuestion(db: Db, sessionId: number, question: Question): void {
  db.prepare(
    "INSERT INTO questions (session_id, topic, text, assumption, answered) VALUES (?,?,?,?,0)",
  ).run(sessionId, question.topic, question.text, question.assumption);
}

export function logAnswer(db: Db, sessionId: number, topic: string, answer: string): void {
  db.prepare(
    "UPDATE questions SET answered = 1, answer = ? WHERE session_id = ? AND topic = ? AND answered = 0",
  ).run(answer, sessionId, topic);
}

export function logTurn(db: Db, sessionId: number, role: "user" | "assistant", content: string): void {
  db.prepare("INSERT INTO turns (session_id, role, content, at) VALUES (?,?,?,?)").run(
    sessionId,
    role,
    content,
    new Date().toISOString(),
  );
}

export interface GateRow {
  gate: string;
  status: "pass" | "fail" | "warn" | "na" | "info";
  evidence: string;
}

/**
 * 从复盘报告的「门槛自检」表格解析出门槛结果。
 * 模型输出的列数不固定（可能是 `| 门槛 | 结果 | 证据 |`，也可能多一列 `#` 或门槛描述），
 * 所以不按固定列号取值，而是：先找 G\d+ 所在单元格，再在其后找第一个带状态符号的单元格。
 */
export function parseGateTable(report: string): GateRow[] {
  const rows: GateRow[] = [];
  const seen = new Set<string>();
  for (const line of report.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || !trimmed.includes("G")) continue;
    const cells = trimmed
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
    const gateIndex = cells.findIndex((cell) => /^G\d+/.test(cell));
    if (gateIndex < 0) continue;
    const gate = /^G\d+/.exec(cells[gateIndex])?.[0] ?? "";
    if (!gate || seen.has(gate)) continue;

    const statusIndex = cells.findIndex((cell, i) => i > gateIndex && /[✅❌⚠️]/.test(cell));
    const infoIndex = cells.findIndex((cell, i) => i > gateIndex && /ℹ️/.test(cell));
    const naIndex = cells.findIndex((cell, i) => i > gateIndex && /不适用/.test(cell));
    let status: GateRow["status"] = "warn";
    let evidence: string;
    if (statusIndex >= 0) {
      const raw = cells[statusIndex];
      status = raw.includes("✅") ? "pass" : raw.includes("❌") ? "fail" : "warn";
      evidence = cells.slice(statusIndex + 1).join(" | ");
    } else if (infoIndex >= 0) {
      status = "info";
      evidence = cells.slice(infoIndex + 1).join(" | ");
    } else if (naIndex >= 0) {
      status = "na";
      evidence = cells.slice(naIndex + 1).join(" | ");
    } else {
      evidence = cells.slice(gateIndex + 1).join(" | ");
    }
    seen.add(gate);
    rows.push({ gate, status, evidence });
  }
  return rows;
}

export function logGateResults(db: Db, replayId: number, rows: GateRow[]): void {
  db.prepare("DELETE FROM gate_results WHERE replay_id = ?").run(replayId);
  const insert = db.prepare("INSERT INTO gate_results (replay_id, gate, status, evidence) VALUES (?,?,?,?)");
  for (const row of rows) insert.run(replayId, row.gate, row.status, row.evidence);
}

export interface StatsOptions {
  race?: string;
  last?: number;
}

export interface Stats {
  replays: number;
  wins: number;
  losses: number;
  byOpponent: Record<string, { games: number; wins: number }>;
  gateViolations: Record<string, { evaluated: number; failed: number; warned: number }>;
  medians: Record<string, number | undefined>;
  unanswered: Record<string, number>;
  profile: string;
}

const fmt = (ms: number | undefined): string => {
  if (ms === undefined) return "—";
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function computeStats(db: Db, options: StatsOptions = {}): Stats {
  const last = options.last ?? 20;
  // 解析不完整的录像（result = unreliable）不进画像
  const filters = ["result != 'unreliable'"];
  const params: unknown[] = [];
  if (options.race) {
    filters.push("me_race = ?");
    params.push(options.race);
  }
  params.push(last);
  const replays = db
    .prepare(`SELECT * FROM replays WHERE ${filters.join(" AND ")} ORDER BY id DESC LIMIT ?`)
    .all(...params) as ReplayRow[];

  const byOpponent: Stats["byOpponent"] = {};
  const metricsList: KeyMetrics[] = [];
  let wins = 0;
  let losses = 0;
  for (const row of replays) {
    if (row.result === "win") wins += 1;
    else if (row.result === "loss") losses += 1;
    const key = row.opp_race ?? "?";
    byOpponent[key] = byOpponent[key] ?? { games: 0, wins: 0 };
    byOpponent[key].games += 1;
    if (row.result === "win") byOpponent[key].wins += 1;
    if (row.metrics) {
      try {
        metricsList.push(JSON.parse(row.metrics) as KeyMetrics);
      } catch {
        // 忽略损坏的 metrics
      }
    }
  }

  const gateViolations: Stats["gateViolations"] = {};
  if (replays.length) {
    const ids = replays.map((r) => r.id);
    const placeholders = ids.map(() => "?").join(",");
    const rows = db
      .prepare(`SELECT replay_id, gate, status FROM gate_results WHERE replay_id IN (${placeholders})`)
      .all(...ids) as { replay_id: number; gate: string; status: string }[];
    const seen = new Set<string>();
    for (const row of rows) {
      const key = `${row.replay_id}|${row.gate}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = (gateViolations[row.gate] = gateViolations[row.gate] ?? {
        evaluated: 0,
        failed: 0,
        warned: 0,
      });
      if (row.status === "na" || row.status === "info") continue;
      entry.evaluated += 1;
      if (row.status === "fail") entry.failed += 1;
      if (row.status === "warn") entry.warned += 1;
    }
  }

  const pick = (fn: (m: KeyMetrics) => number | undefined): number | undefined =>
    median(metricsList.map(fn).filter((v): v is number => v !== undefined));

  const medians: Stats["medians"] = {
    heroSummonMs: pick((m) => m.heroSummonMs),
    secondHeroMs: pick((m) => m.secondHeroMs),
    tier2Ms: pick((m) => m.tier2Ms),
    tier3Ms: pick((m) => m.tier3Ms),
    firstTechUnitMs: pick((m) => m.firstTechUnitMs),
    wellsBeforeTier2: pick((m) => m.wellsBeforeTier2),
    apm: pick((m) => m.apm),
  };

  const unansweredRows = db
    .prepare(
      "SELECT topic, MIN(text) AS text, COUNT(*) AS n FROM questions WHERE answered = 0 GROUP BY topic ORDER BY n DESC LIMIT 5",
    )
    .all() as { topic: string; text: string; n: number }[];
  const unanswered: Record<string, number> = {};
  for (const row of unansweredRows) unanswered[row.text || row.topic] = row.n;

  const stats: Stats = {
    replays: replays.length,
    wins,
    losses,
    byOpponent,
    gateViolations,
    medians,
    unanswered,
    profile: "",
  };
  stats.profile = renderProfile(stats, options.race);
  return stats;
}

const RACE_LABEL: Record<string, string> = { H: "人族", N: "暗夜", O: "兽族", U: "不死", R: "随机" };

function renderProfile(stats: Stats, race?: string): string {
  if (stats.replays === 0) return "";
  const lines: string[] = [];
  const who = race ? RACE_LABEL[race] ?? race : "全部";
  lines.push(`你的历史画像（近 ${stats.replays} 局，${who}；${stats.wins} 胜 ${stats.losses} 负）:`);
  const gates = Object.entries(stats.gateViolations)
    .filter(([, v]) => v.evaluated > 0 && v.failed + v.warned > 0)
    .sort((a, b) => b[1].failed + b[1].warned - (a[1].failed + a[1].warned))
    .slice(0, 5)
    .map(([gate, v]) => `${gate} 违反 ${v.failed + v.warned}/${v.evaluated}`);
  if (gates.length) lines.push(`- 最常违反的门槛: ${gates.join("；")}`);
  const opp = Object.entries(stats.byOpponent)
    .map(([race, v]) => `vs ${RACE_LABEL[race] ?? race} ${v.wins}/${v.games}`)
    .join("，");
  if (opp) lines.push(`- 对阵胜率: ${opp}`);
  lines.push(
    `- timing 中位数: 英雄召唤 ${fmt(stats.medians.heroSummonMs)}，二本 ${fmt(stats.medians.tier2Ms)}，首个科技兵 ${fmt(stats.medians.firstTechUnitMs)}，第二英雄 ${fmt(stats.medians.secondHeroMs)}`,
  );
  const pending = Object.entries(stats.unanswered)
    .map(([topic, n]) => `${topic}×${n}`)
    .join("、");
  if (pending) lines.push(`- 未回答的问题: ${pending}`);
  return lines.join("\n");
}
