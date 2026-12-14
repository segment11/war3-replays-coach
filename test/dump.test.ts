import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDump, renderDump } from "../src/dump.js";
import { loadReplay } from "../src/replay.js";

test("dump 结构与渲染（无 LLM）", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);

  const dump = buildDump(replay, me);
  assert.equal(dump.result, "loss");
  assert.equal(dump.me.race, "暗夜");
  assert.equal(dump.gates.length, 10);
  assert.equal(dump.opponents.length, 1);
  assert.equal(dump.scoutWindows.length, 3, "5:43 的对局只有 3 个侦察窗口");
  assert.match(dump.timeline, /订单时间线/);
  assert.ok(dump.me.items.length >= 2);

  const text = renderDump(dump, "画像示例", {
    askedTopics: { intent: 1 },
    askedTexts: ["3:40 是想开矿吗？"],
    answers: [{ topic: "supply", question: "卡人口吗？", answer: "卡了" }],
  });
  assert.match(text, /## 门槛判定（代码计算，权威/);
  assert.match(text, /「不适用」= 该门槛的前置条件未满足/);
  assert.match(text, /## 侦察窗口真值（回放全图视角；路线由代码判定/);
  assert.match(text, /## 复盘追问状态（本局）/);
  assert.match(text, /玩家已回答: 卡人口吗？ → 卡了/);
  assert.match(text, /## 口径备注/);
  assert.match(text, /分矿按位置判定/);
  assert.match(text, /## 历史画像/);

  const fog = buildDump(replay, me, true);
  assert.deepEqual(fog.opponents, []);
  assert.equal(fog.scoutWindows.length, 0);
  assert.equal(fog.gates.find((g) => g.gate === "G5")?.status, "na");
});
