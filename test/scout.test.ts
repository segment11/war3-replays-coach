import assert from "node:assert/strict";
import { test } from "node:test";
import { loadReplay } from "../src/replay.js";
import {
  SCOUT_PHASES,
  routeFromSignals,
  scoutWindows,
  signalsFromTruth,
  truthAt,
} from "../src/scout.js";

test("路线判定", () => {
  assert.equal(routeFromSignals({ tier3Ms: 7 * 60_000 }).route, "速三本");
  assert.equal(routeFromSignals({ tier2Ms: 3 * 60_000, production: 1 }).route, "科技路线");
  assert.equal(routeFromSignals({ tier2Ms: 5 * 60_000, expansions: 1 }).route, "扩张");
  assert.equal(routeFromSignals({ towers: 3 }).route, "龟缩塔防");
  assert.equal(routeFromSignals({ army: 10 }).route, "快攻");
  assert.equal(routeFromSignals({}).route, "未知");
  assert.equal(routeFromSignals({ tier3Ms: 7 * 60_000 }).confidence, "低", "只有 1 项信号");
  assert.equal(
    routeFromSignals({ tier3Ms: 7 * 60_000, tier2Ms: 3 * 60_000, production: 1, towers: 0 }).confidence,
    "高",
  );
});

test("回放真值与侦察窗口", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  const opponent = replay.players.find((p) => p.team !== me!.team);
  assert.ok(me && opponent);

  const truth = truthAt(replay, opponent, 240_000);
  assert.ok(
    truth.tier2Ms !== undefined && truth.tier2Ms > 225_000 && truth.tier2Ms < 235_000,
    `对手约 03:50 升亡者大厅，实际 ${truth.tier2Ms}`,
  );
  assert.equal(truth.production, 1, "04:00 时只有 1 个地穴（第 2 个 04:51 才下单）");
  assert.equal(truth.towers, 1, "只有蛛魔塔算防御塔");
  assert.equal(truth.ziggurats, 3, "通灵塔单独计数");
  assert.equal(truth.expansions, 0);
  assert.equal(
    routeFromSignals(signalsFromTruth(truth)).route,
    "快攻",
    "4:00 前 11 只食尸鬼且二本不算早 → 快攻",
  );

  const windows = scoutWindows(replay, me);
  assert.equal(windows.length, SCOUT_PHASES.filter((p) => p.fromMs <= replay.meta.durationMs).length);
  assert.match(windows[0], /opening 窗口/);
  assert.match(windows[0], /应判为/);
});
