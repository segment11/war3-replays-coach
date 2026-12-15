import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateGates, renderGateTable } from "../src/gates.js";
import { keyMetrics } from "../src/metrics.js";
import { distinctHeroSummons } from "../src/war3data.js";
import { loadReplay } from "../src/replay.js";

const gateOf = (results: ReturnType<typeof evaluateGates>, gate: string) =>
  results.find((r) => r.gate === gate);

test("门槛代码判定：5:43 速败的暗夜对局", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);
  const results = evaluateGates(replay, me);

  assert.equal(results.length, 10, "G1-G10");
  assert.equal(gateOf(results, "G1")?.status, "info", "G1 已降为观察项（1,096 局里与胜负无相关性）");
  assert.equal(gateOf(results, "G2")?.status, "fail", "全程无二本");
  assert.equal(gateOf(results, "G3")?.status, "na", "对局不足 7:30 且无科技兵");
  assert.equal(gateOf(results, "G4")?.status, "na");
  assert.equal(gateOf(results, "G5")?.status, "fail", "对手 03:50 二本后无应对");
  assert.equal(gateOf(results, "G6")?.status, "na", "未升二本");
  assert.equal(gateOf(results, "G7")?.status, "na", "只有 1 个英雄且对局不足 6:00");
  assert.equal(gateOf(results, "G8")?.status, "warn", "两棵分矿：一棵缺件（井 2 兵力 4），一棵只缺塔");
  assert.equal(gateOf(results, "G9")?.status, "na");
  assert.equal(gateOf(results, "G10")?.status, "info", "G10 已降为观察项（井数与胜负无相关性）");

  assert.match(gateOf(results, "G5")?.evidence ?? "", /对手二本 03:50/);
  assert.match(gateOf(results, "G8")?.evidence ?? "", /分矿 03:46/);
  assert.match(gateOf(results, "G8")?.evidence ?? "", /（缺塔）/);
  assert.match(gateOf(results, "G1")?.evidence ?? "", /祭坛 00:04 → 英雄召唤 01:06，间隔 62s/);
  assert.match(gateOf(results, "G1")?.evidence ?? "", /参考线: 祭坛 ≤00:15、间隔 ≤90s/);
  assert.match(gateOf(results, "G10")?.evidence ?? "", /井 全程3，8:00 前 3（观察项/);
  assert.match(renderGateTable(results), /\| G1 \| ℹ️ 观察项 \|/);
});

test("门槛代码判定：35 分钟运营胜局", async () => {
  const replay = await loadReplay("replays/ne-win_vs-orc_moonbg_concealedhill.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);
  const results = evaluateGates(replay, me);

  assert.equal(gateOf(results, "G1")?.status, "info");
  assert.equal(gateOf(results, "G2")?.status, "pass", "二本 03:10");
  assert.equal(gateOf(results, "G3")?.status, "pass", "树妖 07:28");
  assert.equal(gateOf(results, "G4")?.status, "pass", "树妖 + 利爪 + 山岭");
  assert.equal(gateOf(results, "G7")?.status, "pass", "第二英雄 05:50");
  // 猎手大厅 02:00 早于对手二本 03:22 → 状态判定算已具备，不再要求窗口内的新订单
  assert.equal(gateOf(results, "G5")?.status, "pass");
  assert.match(gateOf(results, "G5")?.evidence ?? "", /已具备 猎手大厅 02:00/);
  assert.equal(gateOf(results, "G9")?.status, "pass", "自然祝福 05:45");
  // 猎手大厅 02:00 早于二本 03:10 → 已具备
  assert.equal(gateOf(results, "G6")?.status, "pass");
  assert.match(gateOf(results, "G6")?.evidence ?? "", /早于二本/);
});

test("非暗夜种族不套用暗夜门槛", async () => {
  const replay = await loadReplay("replays/ced_vs_lyn.w3g");
  const orc = replay.players.find((p) => p.race === "O");
  assert.ok(orc);
  assert.deepEqual(evaluateGates(replay, orc), []);
  assert.equal(renderGateTable([]), "（该种族暂无门槛清单）");
});

test("迷雾模式：G5 无对手数据时判为不适用", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);
  const fog = evaluateGates(replay, me, true);
  assert.equal(gateOf(fog, "G5")?.status, "na");
});

test("同一英雄重复召唤订单不算第二英雄", async () => {
  const replay = await loadReplay("replays/ne-loss_vs-orc_focus_hammerfall.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);

  const rawHeroOrders = replay.events.filter((e) => e.playerId === me.id && e.kind === "hero");
  assert.ok(rawHeroOrders.length >= 3, "这局有重复召唤订单");
  const distinct = distinctHeroSummons(replay.events, me.id);
  assert.ok(distinct.length < rawHeroOrders.length, "去重后英雄数应少于订单数");
  assert.equal(distinct[0].name, "丛林守护者");
  assert.equal(distinct[1].name, "被遗忘的圣骑士", "3.0 新英雄 Forsaken Paladin 应有可读中文名");

  const metrics = keyMetrics(replay, me);
  assert.ok((metrics.secondHeroMs ?? 0) > 300_000, "第二英雄应是 06:05 的 Npal，不是 01:07 的重复订单");
  const g7 = evaluateGates(replay, me).find((r) => r.gate === "G7");
  assert.match(g7?.evidence ?? "", /被遗忘的圣骑士/);
  assert.equal(g7?.status, "pass", "06:05 在 06:30 门槛内（44 局样本中位数 06:08）");
});
