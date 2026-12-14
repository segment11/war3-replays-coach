import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computeStats,
  endSession,
  logAnswer,
  logGateResults,
  logQuestion,
  logTurn,
  openDb,
  parseGateTable,
  resetDb,
  startSession,
  upsertReplay,
} from "../src/db.js";
import { keyMetrics, median } from "../src/metrics.js";
import { loadReplay } from "../src/replay.js";

const FILE = "replays/wan_vs_trunks.w3g";

test("关键 timing 提取", async () => {
  const replay = await loadReplay(FILE);
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);
  const metrics = keyMetrics(replay, me);
  assert.ok(metrics.heroSummonMs !== undefined && metrics.heroSummonMs > 0);
  assert.equal(metrics.tier2Ms, undefined, "这局没升二本");
  assert.equal(metrics.wellsTotal, 3);
  assert.equal(metrics.heroes, 1);
  assert.equal(metrics.firstTechUnitMs, undefined, "没有科技兵");
  assert.ok(metrics.workers >= 10);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 3);
  assert.equal(median([]), undefined);
});

test("门槛自检表解析（兼容三列 / 四列表格）", () => {
  const rows = parseGateTable(
    [
      "| 门槛 | 结果 | 证据 |",
      "|---|---|---|",
      "| G1 | ✅ | 英雄召唤 01:06 |",
      "| G2 二本 ≤ 04:30 | ✅ | 战争之树 02:41 |",
      "| G3 | ❌ | 首个科技兵 09:02 |",
      "| G4 | ⚠️ | 第二英雄 10:31 |",
      "| G5 | 不适用 | 玩家不是暗夜 |",
      "普通文字 | 忽略 |",
      "| # | 门槛 | 结果 | 证据 |",
      "|---|------|------|------|",
      "| G6 | 对手关键科技后 90 秒内应对 | ❌ | 黑色城堡 05:24 → 树妖 09:02 |",
      "| G7 | 二本后 3 分钟内产能建筑 | 不适用 | 未升二本 |",
    ].join("\n"),
  );
  assert.deepEqual(rows, [
    { gate: "G1", status: "pass", evidence: "英雄召唤 01:06" },
    { gate: "G2", status: "pass", evidence: "战争之树 02:41" },
    { gate: "G3", status: "fail", evidence: "首个科技兵 09:02" },
    { gate: "G4", status: "warn", evidence: "第二英雄 10:31" },
    { gate: "G5", status: "na", evidence: "玩家不是暗夜" },
    { gate: "G6", status: "fail", evidence: "黑色城堡 05:24 → 树妖 09:02" },
    { gate: "G7", status: "na", evidence: "未升二本" },
  ]);
});

test("入库、统计与清空", async () => {
  const db = await openDb(":memory:");
  try {
    const replay = await loadReplay(FILE);
    const me = replay.players.find((p) => p.race === "N");
    assert.ok(me);

    const id1 = upsertReplay(db, FILE, replay, me);
    const id2 = upsertReplay(db, FILE, replay, me);
    assert.equal(id1, id2, "同一文件重复入库应复用同一行");

    const sessionId = startSession(db, { mode: "review", replayId: id1 });
    logQuestion(db, sessionId, { topic: "supply", text: "卡人口吗？", assumption: "按没卡算" });
    logAnswer(db, sessionId, "supply", "卡了");
    logQuestion(db, sessionId, { topic: "order-done", text: "猎手大厅造完了吗？", assumption: "按没造完算" });
    logTurn(db, sessionId, "user", "这局哪里出问题？");
    logGateResults(db, id1, [
      { gate: "G1", status: "pass", evidence: "英雄召唤 01:06" },
      { gate: "G2", status: "fail", evidence: "未建造战争之树" },
      { gate: "G3", status: "warn", evidence: "树妖 09:02" },
    ]);
    endSession(db, sessionId);

    const stats = computeStats(db, { race: "N" });
    assert.equal(stats.replays, 1);
    assert.equal(stats.losses, 1);
    assert.equal(stats.byOpponent.U?.games, 1);
    assert.equal(stats.gateViolations.G2?.failed, 1);
    assert.equal(stats.gateViolations.G1?.failed, 0);
    assert.equal(stats.unanswered["猎手大厅造完了吗？"], 1, "未回答问题按问题文本聚合");
    assert.match(stats.profile, /近 1 局/);
    assert.match(stats.profile, /G2 违反 1\/1/);
    assert.match(stats.profile, /vs 不死 0\/1/);
    assert.match(stats.profile, /英雄召唤 01:06/);

    // 重新分析同一局会覆盖门槛结果而不是叠加
    logGateResults(db, id1, [{ gate: "G2", status: "fail", evidence: "仍未升二本" }]);
    const after = computeStats(db, { race: "N" });
    assert.equal(after.gateViolations.G2?.evaluated, 1);

    resetDb(db);
    const empty = computeStats(db, { race: "N" });
    assert.equal(empty.replays, 0);
    assert.equal(empty.profile, "");
  } finally {
    db.close();
  }
});
