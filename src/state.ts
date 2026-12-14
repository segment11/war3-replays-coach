import { fmtTime, raceName } from "./ids.js";
import type { GameEvent, PlayerInfo, Replay } from "./types.js";

const ORDER_KINDS = new Set(["building", "unit", "upgrade", "item"]);

const ordersOf = (events: GameEvent[], playerId: number, untilMs: number): GameEvent[] =>
  events.filter((e) => e.playerId === playerId && e.ms <= untilMs && ORDER_KINDS.has(e.kind));

/** 赛后复盘用的完整时间线 */
export function renderFullTimeline(replay: Replay, me: PlayerInfo, hideOpponent = false): string {
  const parts: string[] = [];
  parts.push(
    `地图: ${replay.meta.map} | 版本: ${replay.meta.version} | 时长: ${fmtTime(replay.meta.durationMs)} | 对阵: ${replay.meta.matchup}`,
  );
  const winner =
    replay.meta.winningTeam < 0
      ? "未知"
      : replay.meta.winningTeam === me.team
        ? "我方获胜"
        : "对手获胜";
  parts.push(`结果: ${winner}`);

  const sides: { label: string; player: PlayerInfo }[] = [{ label: "我方", player: me }];
  for (const p of replay.players) {
    if (p.team !== me.team && !hideOpponent) sides.push({ label: "对手", player: p });
  }

  for (const { label, player } of sides) {
    parts.push(`\n=== ${label}: ${player.name}（${raceName(player.race)}） 场均APM ${player.apm} ===`);
    const chronology = ordersOf(replay.events, player.id, Number.MAX_SAFE_INTEGER)
      .map((e) => `${fmtTime(e.ms)}${e.kind === "building" ? "[建]" : e.kind === "unit" ? "[兵]" : e.kind === "upgrade" ? "[科]" : "[物]"}${e.name}`)
      .join(" ");
    parts.push(`订单时间线: ${chronology || "（无）"}`);
    for (const hero of player.heroes) {
      const skills = hero.skillOrder.map((s) => `${fmtTime(s.ms)}${s.name}`).join(" ");
      const summon = hero.summonMs !== undefined ? fmtTime(hero.summonMs) : "未知";
      parts.push(`英雄 ${hero.name} 召唤${summon} 已学${hero.level}点 技能顺序: ${skills || "（无）"}`);
    }
    const handovers = replay.events.filter(
      (e) => e.playerId === player.id && (e.kind === "item_give" || e.kind === "item_ground"),
    );
    if (handovers.length) {
      parts.push(
        `物品交接/地面物品（ID 未知）: ${handovers
          .map((e) => `${fmtTime(e.ms)}${e.kind === "item_give" ? "交接" : "地面"}`)
          .join(" ")}`,
      );
    }
    const chats = replay.events.filter((e) => e.playerId === player.id && e.kind === "chat");
    if (chats.length) {
      parts.push(`聊天: ${chats.map((e) => `${fmtTime(e.ms)}「${e.text ?? ""}」`).join(" ")}`);
    }
    const leaves = replay.events.filter((e) => e.playerId === player.id && e.kind === "leave");
    if (leaves.length) {
      parts.push(`离开对局: ${leaves.map((e) => `${fmtTime(e.ms)} ${e.text ?? ""}`.trim()).join(" ")}`);
    }
    const revive = replay.events.filter((e) => e.playerId === player.id && e.kind === "revive_cancel");
    if (revive.length) parts.push(`英雄阵亡(取消复活): ${revive.map((e) => fmtTime(e.ms)).join(" ")}`);
    parts.push(`每分钟APM: ${player.apmPerMinute.join(" ")}`);
    parts.push(
      `操作构成: ${Object.entries(player.actionCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k}=${v}`)
        .join(" ")}`,
    );
  }
  return parts.join("\n");
}
