import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ITEM_PHASES,
  aggregateItems,
  categorize,
  handoverEvents,
  itemEvents,
  renderItemReference,
  renderItemReferenceCompact,
} from "../src/items.js";
import { loadReplay } from "../src/replay.js";

test("物品分类", () => {
  assert.equal(categorize("治疗药膏"), "消耗品");
  assert.equal(categorize("城镇传送卷轴"), "消耗品");
  assert.equal(categorize("速度之靴"), "装备");
  assert.equal(categorize("毒液宝珠"), "装备");
  assert.equal(categorize("力量之书"), "书");
  assert.equal(categorize("Staff of Preservation"), "宝物");
  assert.equal(categorize("Moonstone"), "宝物");
  assert.equal(categorize("Anti-magic Potion"), "消耗品");
  assert.equal(categorize("完全没见过的名字"), "其他");
});

test("物品订单与交接事件提取", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me);

  const items = itemEvents(replay, me);
  assert.ok(items.length >= 2, "这局暗夜买过东西");
  assert.ok(items.every((e) => e.category !== undefined));
  assert.deepEqual(
    items.map((e) => e.name).sort(),
    ["传送法杖", "速度之靴"].sort(),
  );

  // 交接 / 地面物品事件不带物品 ID，但时间线要有
  const handovers = handoverEvents(replay, me);
  for (const event of handovers) {
    assert.ok(event.kind === "item_give" || event.kind === "item_ground");
    assert.match(event.name, /ID 未知/);
  }
  const allKinds = new Set(replay.events.map((e) => e.kind));
  assert.ok(allKinds.has("item"), "应有物品订单事件");
});

test("聚合与参考表渲染", async () => {
  const wins = [];
  const losses = [];
  for (const file of [
    "replays/ne-win_vs-undead_lastrefuge.w3g",
    "replays/ne-win_vs-human_changer_springtime.w3g",
  ]) {
    const replay = await loadReplay(file);
    const me = replay.players.find((p) => p.race === "N");
    assert.ok(me);
    wins.push({ replay, me });
  }
  for (const file of ["replays/wan_vs_trunks.w3g", "replays/ne-loss_vs-orc_focus_hammerfall.w3g"]) {
    const replay = await loadReplay(file);
    const me = replay.players.find((p) => p.race === "N");
    assert.ok(me);
    losses.push({ replay, me });
  }

  const all = aggregateItems(wins);
  assert.equal(all.games, 2);
  assert.ok(all.items.size > 0);
  for (const info of all.items.values()) {
    assert.ok(info.games <= 2);
    assert.ok(info.orders >= info.games);
  }

  const opening = aggregateItems(wins, ITEM_PHASES[0]);
  assert.equal(opening.items.size, 0, "开局期样本里没有物品订单");

  const detail = renderItemReference([
    { label: "胜局", entries: wins },
    { label: "负局", entries: losses },
  ]);
  assert.match(detail, /### 胜局（2 局）/);
  assert.match(detail, /开局 <03:00/);
  assert.match(detail, /后期 >10:00/);

  const compact = renderItemReferenceCompact([
    { label: "胜局", entries: wins },
    { label: "负局", entries: losses },
  ]);
  assert.match(compact, /胜局（2 局）常见/);
  assert.match(compact, /负局（2 局）常见/);
});
