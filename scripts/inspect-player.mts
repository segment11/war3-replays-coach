/**
 * 打印某一方（默认暗夜）的全部订单，用来核对门槛证据是否算对。
 *
 * 用法:
 *   node --import tsx scripts/inspect-player.mts <replay.w3g> [--race N] [--until 3]
 *
 * --until N 只打印前 N 分钟的完整事件（默认全部）。
 */
import { loadReplay } from "../src/replay.js";

const argv = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 ? argv[index + 1] : undefined;
};
const file = argv.find((arg, i) => !arg.startsWith("--") && argv[i - 1]?.startsWith("--") !== true);
if (!file) {
  console.error("用法: node --import tsx scripts/inspect-player.mts <replay.w3g> [--race N] [--until 3]");
  process.exit(1);
}
const race = (flag("race") ?? "N").toUpperCase();
const untilMin = Number(flag("until") ?? "999");

const replay = await loadReplay(file);
const me = replay.players.find((p) => p.race === race) ?? replay.players[0]!;
const others = replay.players.filter((p) => p.id !== me.id);
console.log(
  `我方: ${me.name}（${me.race}）id=${me.id} | 对手: ${others.map((p) => `${p.name}(${p.race}) id=${p.id}`).join(", ") || "无"}`,
);
console.log(
  `版本 ${replay.meta.version} | 地图 ${replay.meta.map} | 时长 ${(replay.meta.durationMs / 60000).toFixed(1)}min | 事件 ${replay.events.length} | 解析告警 ${replay.meta.parseWarnings}/${replay.meta.commandBlocks}`,
);

const mine = replay.events.filter((e) => e.playerId === me.id);
const fmt = (ms: number): string =>
  `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

const byKind = new Map<string, Map<string, { n: number; first: number; id: string }>>();
for (const event of mine) {
  const kinds = byKind.get(event.kind) ?? new Map<string, { n: number; first: number; id: string }>();
  const current = kinds.get(event.name);
  if (current) current.n += 1;
  else kinds.set(event.name, { n: 1, first: event.ms, id: event.id });
  byKind.set(event.kind, kinds);
}

for (const kind of ["building", "unit", "upgrade", "hero", "item"]) {
  const kinds = byKind.get(kind);
  if (!kinds) continue;
  const total = [...kinds.values()].reduce((sum, v) => sum + v.n, 0);
  console.log(`\n--- ${kind}（${total} 个订单）---`);
  for (const [name, v] of [...kinds.entries()].sort((a, b) => a[1].first - b[1].first)) {
    console.log(`  ${fmt(v.first)} ${name} [${v.id}] ×${v.n}`);
  }
}

console.log(`\n--- 前 ${untilMin >= 999 ? "全部" : `${untilMin} 分钟`} 完整事件 ---`);
for (const event of mine.filter((e) => e.ms <= untilMin * 60_000)) {
  const pos = event.pos ? ` @${Math.round(event.pos[0])},${Math.round(event.pos[1])}` : "";
  console.log(`  ${fmt(event.ms)} ${event.kind.padEnd(12)} ${event.name} [${event.id}]${pos}`);
}
