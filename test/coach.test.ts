import assert from "node:assert/strict";
import { test } from "node:test";
import { dataFilterFor, rosterNames } from "../src/coach.js";
import { loadReplay } from "../src/replay.js";

test("可用清单覆盖暗夜二本 / 三本基地", () => {
  const roster = rosterNames("N");
  assert.ok(roster.includes("纪元之树[二本]"));
  assert.ok(roster.includes("永恒之树[三本]"));
  assert.ok(roster.includes("树妖"));
});

test("dataFilterFor：英雄召唤后祭坛视为完成", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);

  const filter = dataFilterFor(replay, me);
  assert.deepEqual(filter.confirmedComplete, ["祭坛"]);
  assert.ok(filter.myOrders.some((order) => order.name === "长者祭坛"));
  assert.ok(filter.myOrders.every((order) => order.ms >= 0));
});
