import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { computeStats, openDb, upsertReplay } from "../src/db.js";
import { evaluateGates } from "../src/gates.js";
import { ReplayParseError, hasUnreliableData, isOneVsOne, loadReplay } from "../src/replay.js";
import type { PlayerInfo, Replay } from "../src/types.js";

const player = (id: number, team: number, race: string): PlayerInfo => ({
  id,
  name: `p${id}`,
  team,
  race,
  apm: 100,
  apmPerMinute: [],
  actionCounts: {},
  heroes: [],
});

const synthetic = (overrides: Partial<Replay> = {}): Replay => ({
  file: "synthetic.w3g",
  meta: {
    map: "test",
    version: "1.32",
    buildNumber: 0,
    durationMs: 600_000,
    matchup: "NvO",
    winningTeam: 0,
    gameType: "1on1",
    observers: [],
    parseWarnings: 0,
    commandBlocks: 10_000,
    fingerprint: "fp-1",
  },
  players: [player(1, 0, "N"), player(2, 1, "O")],
  events: [],
  ...overrides,
});

test("解析失败给可读提示，不吐堆栈", async () => {
  await assert.rejects(
    () => loadReplay("replays/__missing__.w3g"),
    (error: unknown) => {
      assert.ok(error instanceof ReplayParseError);
      assert.match(error.message, /找不到录像文件/);
      return true;
    },
  );

  const dir = await mkdtemp(path.join(tmpdir(), "war3-coach-"));
  const empty = path.join(dir, "empty.w3g");
  await writeFile(empty, "");
  await assert.rejects(
    () => loadReplay(empty),
    (error: unknown) => {
      assert.ok(error instanceof ReplayParseError);
      assert.match(error.message, /文件是空的/);
      return true;
    },
  );

  const garbage = path.join(dir, "garbage.w3g");
  await writeFile(garbage, "not a replay");
  await assert.rejects(
    () => loadReplay(garbage),
    (error: unknown) => {
      assert.ok(error instanceof ReplayParseError);
      assert.match(error.message, /无法解析/);
      return true;
    },
  );
});

test("非 1v1 对局：门槛清单整体不适用", () => {
  const replay = synthetic({ players: [player(1, 0, "N"), player(2, 0, "N"), player(3, 1, "O")] });
  assert.equal(isOneVsOne(replay), false);
  const results = evaluateGates(replay, replay.players[0]!);
  assert.equal(results.length, 1);
  assert.equal(results[0]?.status, "na");
  assert.match(results[0]?.evidence ?? "", /非 1v1/);
});

test("解析告警过多：门槛不可靠，整体不适用", () => {
  const broken = synthetic({
    meta: { ...synthetic().meta, parseWarnings: 1_500, commandBlocks: 20_000 },
  });
  assert.equal(hasUnreliableData(broken), true);
  const results = evaluateGates(broken, broken.players[0]!);
  assert.equal(results.length, 1);
  assert.equal(results[0]?.status, "na");
  assert.match(results[0]?.evidence ?? "", /解析不完整/);

  // 少量告警（占命令块比例很低）仍照常判定
  const mostlyFine = synthetic({
    meta: { ...synthetic().meta, parseWarnings: 8, commandBlocks: 20_000 },
  });
  assert.equal(hasUnreliableData(mostlyFine), false);
  assert.equal(evaluateGates(mostlyFine, mostlyFine.players[0]!).length, 10);
});

test("对局指纹稳定，不同对局不同", async () => {
  const a = await loadReplay("replays/wan_vs_trunks.w3g");
  const b = await loadReplay("replays/wan_vs_trunks.w3g");
  const c = await loadReplay("replays/ced_vs_lyn.w3g");
  assert.equal(a.meta.fingerprint, b.meta.fingerprint);
  assert.notEqual(a.meta.fingerprint, c.meta.fingerprint);
  assert.equal(a.meta.parseWarnings, 0, "正常录像不应有解析告警");
  assert.ok(a.meta.commandBlocks > 0);
});

test("同一局不同文件按指纹去重；解析不完整的录像不进画像", async () => {
  const db = await openDb(":memory:");
  const dir = await mkdtemp(path.join(tmpdir(), "war3-coach-db-"));
  const files = await Promise.all(
    ["a", "b", "c", "d"].map(async (name) => {
      const file = path.join(dir, `${name}.w3g`);
      await writeFile(file, `content-${name}`);
      return file;
    }),
  );
  try {
    const replay = synthetic();
    const me = replay.players[0]!;
    const idA = upsertReplay(db, files[0]!, replay, me);
    const idB = upsertReplay(db, files[1]!, replay, me);
    assert.equal(idA, idB, "内容指纹相同应复用同一行（字节不同也算同一局）");
    assert.equal((db.prepare("SELECT COUNT(*) AS n FROM replays").get() as { n: number }).n, 1);

    const other = synthetic({ meta: { ...replay.meta, fingerprint: "fp-2" } });
    const idC = upsertReplay(db, files[2]!, other, me);
    assert.notEqual(idC, idA, "另一局应新建一行");

    const broken = synthetic({ meta: { ...replay.meta, fingerprint: "fp-3", parseWarnings: 900 } });
    upsertReplay(db, files[3]!, broken, me);
    const row = db.prepare("SELECT result FROM replays WHERE fingerprint = ?").get("fp-3") as { result: string };
    assert.equal(row.result, "unreliable");

    const stats = computeStats(db, { race: "N" });
    assert.equal(stats.replays, 2, "unreliable 的录像不计入历史画像");
  } finally {
    db.close();
  }
});
