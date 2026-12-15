import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import W3GReplay from "w3gjs";
import { classify, decodeOrderId, fmtTime, heroName, nameOf, raceName } from "../src/ids.js";
import { dedupeBuildings, loadReplay } from "../src/replay.js";
import { renderFullTimeline } from "../src/state.js";

const FILE = "replays/ced_vs_lyn.w3g";

test("id 映射与解码", () => {
  assert.equal(decodeOrderId([..."tlao"].map((c) => c.charCodeAt(0))), "oalt");
  assert.equal(decodeOrderId([0x03, 0x00, 0x00, 0x00]), null);
  assert.equal(classify("oalt"), "building");
  assert.equal(classify("opeo"), "unit");
  assert.equal(classify("Robs"), "upgrade");
  assert.equal(classify("hslv"), "item");
  assert.equal(classify("AOsf"), "hero_skill");
  assert.equal(classify("zzzz"), null);
  assert.equal(nameOf("eate"), "长者祭坛");
  assert.equal(nameOf("AEmb"), "法力燃烧");
  assert.match(nameOf("ncen"), /Centaur/);
  assert.equal(heroName("Edem"), "恶魔猎手");
  assert.equal(raceName("N"), "暗夜");
  assert.equal(fmtTime(125_000), "02:05");
});

test("解析样本录像", async () => {
  const replay = await loadReplay(FILE);
  assert.equal(replay.players.length, 2);
  assert.equal(replay.meta.gameType, "1on1");
  assert.ok(replay.meta.durationMs > 300_000);
  assert.ok(replay.events.length > 100);

  for (let i = 1; i < replay.events.length; i += 1) {
    assert.ok(replay.events[i].ms >= replay.events[i - 1].ms, "事件必须按时间升序");
  }

  for (const player of replay.players) {
    assert.ok(player.heroes.length >= 1, `${player.name} 应该有英雄`);
    assert.ok(player.apm > 0);
    assert.ok(player.apmPerMinute.length > 0);
  }
});

test("订单数量与 w3gjs 内部统计一致（建筑允许因去重更少）", async () => {
  const replay = await loadReplay(FILE);
  const parser = new W3GReplay();
  await parser.parse(readFileSync(FILE));

  for (const raw of Object.values(parser.players)) {
    const player = raw as unknown as {
      id: number;
      units: { order: unknown[] };
      upgrades: { order: unknown[] };
      items: { order: unknown[] };
      buildings: { order: unknown[] };
    };
    const count = (kind: string): number =>
      replay.events.filter((e) => e.playerId === player.id && e.kind === kind).length;

    assert.equal(count("unit"), player.units.order.length);
    assert.equal(count("upgrade"), player.upgrades.order.length);
    assert.equal(count("item"), player.items.order.length);
    assert.ok(count("building") <= player.buildings.order.length);
    // 去重会合并「同一落点重复下单」，所以允许比 w3gjs 少一些
    assert.ok(count("building") >= player.buildings.order.length - 10);
  }
});

test("建筑重复点击去重", async () => {
  const replay = await loadReplay(FILE);
  const buildings = replay.events.filter((e) => e.kind === "building");
  for (let i = 0; i < buildings.length; i += 1) {
    for (let j = i + 1; j < buildings.length; j += 1) {
      const a = buildings[i];
      const b = buildings[j];
      if (a.playerId !== b.playerId || a.id !== b.id) continue;
      if (b.ms - a.ms > 10_000) continue;
      if (!a.pos || !b.pos) continue;
      const distance = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]);
      assert.ok(distance >= 100, `重复建筑订单未去重: ${a.id} @ ${a.ms} / ${b.ms}`);
    }
  }
});

test("英雄召唤订单被识别（暗夜对局）", async () => {
  const replay = await loadReplay("replays/wan_vs_trunks.w3g");
  const me = replay.players.find((p) => p.race === "N");
  assert.ok(me, "应该有一方是暗夜");
  const hero = me.heroes[0];
  assert.ok(hero, "应该有英雄");
  assert.equal(hero.name, "恶魔猎手");
  assert.ok(hero.summonMs !== undefined && hero.summonMs > 0, "应该拿到召唤时间");
  const summonEvents = replay.events.filter((e) => e.kind === "hero" && e.playerId === me.id);
  assert.ok(summonEvents.length >= 1);
  // 同一局里重复点击祭坛不应产生两个英雄
  const altars = replay.events.filter(
    (e) => e.kind === "building" && e.playerId === me.id && e.name === "长者祭坛",
  );
  assert.equal(altars.length, 1, "重复祭坛订单应被去重");
});

test("完整时间线包含双方与英雄信息", async () => {
  const replay = await loadReplay(FILE);
  const me = replay.players[0];
  const text = renderFullTimeline(replay, me);
  assert.match(text, /=== 我方/);
  assert.match(text, /=== 对手/);
  assert.match(text, /英雄 /);
  assert.match(text, /每分钟APM/);

  const fog = renderFullTimeline(replay, me, true);
  assert.doesNotMatch(fog, /=== 对手/);
});

test("建筑去重规则：同一落点短时间重复下单合并，贴着摆的人口建筑保留", () => {
  const base = { playerId: 1, kind: "building" as const, id: "emow", name: "月亮井" };
  const events = [
    { ...base, ms: 1000, pos: [0, 0] as [number, number], placed: true },
    { ...base, ms: 2000, pos: [10, 10] as [number, number], placed: true }, // 同落点 1 秒后重下 → 合并
    { ...base, ms: 61_000, pos: [0, 192] as [number, number], placed: true }, // 贴着摆的井（192 单位）→ 保留
    { ...base, ms: 62_000, pos: [192, 0] as [number, number], placed: true }, // 另一口井 → 保留
    { ...base, ms: 200_000, pos: [0, 0] as [number, number], placed: true }, // 同落点但 3 分钟后（重建）→ 保留
    { ...base, ms: 300_000 }, // 无坐标、无 placed → 保留
    { ...base, ms: 301_000 }, // 1 秒内无坐标重复 → 合并
  ];
  const kept = dedupeBuildings(events);
  assert.deepEqual(kept.map((e) => e.ms), [1000, 61_000, 62_000, 200_000, 300_000]);
});

test("人口建筑不会被去重合并掉（回归：旧规则把紧贴着摆的农舍 / 井 / 兽栏合并）", async () => {
  const SUPPLY = new Set(["hhou", "emow", "otrb", "uzig"]);
  for (const file of readdirSync("replays").filter((f) => f.endsWith(".w3g")).sort()) {
    const path = `replays/${file}`;
    const replay = await loadReplay(path);
    const parser = new W3GReplay();
    await parser.parse(readFileSync(path));
    for (const raw of Object.values(parser.players) as any[]) {
      const rawCount = (raw.buildings?.order ?? []).filter((o: any) => SUPPLY.has(o.id)).length;
      const ours = replay.events.filter(
        (e) => e.kind === "building" && e.playerId === raw.id && SUPPLY.has(e.id),
      ).length;
      // 只允许合并掉「同一落点 10 秒内重复点击」的那一两座，不能把一排建筑合并掉
      assert.ok(rawCount - ours <= 1, `${file} ${raw.name}: w3gjs ${rawCount} 座人口建筑，我们只剩 ${ours} 座`);
    }
  }
});
