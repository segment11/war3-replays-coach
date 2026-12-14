import { readFile } from "node:fs/promises";
import W3GReplay from "w3gjs";
import type { Action, GameDataBlock, TimeslotBlock } from "w3gjs";
import { abilityToHero, classify, decodeOrderId, heroName, isHeroUnit, nameOf } from "./ids.js";
import type { GameEvent, HeroInfo, PlayerInfo, Replay } from "./types.js";

const isTimeslot = (b: GameDataBlock): b is TimeslotBlock => b.id === 0x1f || b.id === 0x1e;

/**
 * 只取真正的订单 id：0x10/0x11/0x12/0x13 的 orderId，以及 0x14 的 orderId1。
 * 0x14 的 orderId2 不是订单（w3gjs 也只用 orderId1），拿它建事件会造出归属错误的假订单。
 */
const orderIdsOf = (action: Action): number[][] => {
  const record = action as unknown as Record<string, unknown>;
  const out: number[][] = [];
  for (const key of ["orderId", "orderId1"]) {
    const value = record[key];
    if (Array.isArray(value)) out.push(value as number[]);
  }
  return out;
};

const targetOf = (action: Action): [number, number] | undefined => {
  const record = action as unknown as Record<string, unknown>;
  const target = (record.target ?? record.targetA) as [number, number] | undefined;
  return Array.isArray(target) ? target : undefined;
};

/** 同一建筑在短时间内、相近位置重复下单视为重复点击（w3gjs 会把两次点击都记成订单） */
export const dedupeBuildings = (events: GameEvent[]): GameEvent[] => {
  const lastByPlayer = new Map<number, GameEvent[]>();
  const out: GameEvent[] = [];
  for (const event of events) {
    if (event.kind !== "building") {
      out.push(event);
      continue;
    }
    const previous = lastByPlayer.get(event.playerId) ?? [];
    const duplicate = previous.some((prev) => {
      if (prev.id !== event.id) return false;
      const distance =
        prev.pos && event.pos ? Math.hypot(prev.pos[0] - event.pos[0], prev.pos[1] - event.pos[1]) : null;
      // 真正的落位订单（0x11）落在同一处（<200 单位）视为重复下单，不限时间
      if (prev.placed && event.placed && distance !== null && distance < 200) return true;
      if (event.ms - prev.ms > 3000) return false;
      if (distance === null) return event.ms - prev.ms < 1200;
      return distance < 400;
    });
    if (duplicate) continue;
    previous.push(event);
    lastByPlayer.set(event.playerId, previous);
    out.push(event);
  }
  return out;
};

export async function loadReplay(file: string): Promise<Replay> {
  const buffer = await readFile(file);
  const parser = new W3GReplay();
  const events: GameEvent[] = [];
  let clock = 0;

  parser.on("gamedatablock", (block: GameDataBlock) => {
    if (isTimeslot(block)) {
      clock += block.timeIncrement;
      for (const command of block.commandBlocks) {
        const playerId = command.playerId;
        for (const action of command.actions) {
          for (const rawOrderId of orderIdsOf(action)) {
            const id = decodeOrderId(rawOrderId);
            if (!id) continue;
            if (id === "tert" || id === "tret") {
              events.push({ ms: clock, playerId, kind: "retrain", id, name: "重修技能" });
              continue;
            }
            const kind = classify(id);
            if (!kind) {
              if (isHeroUnit(id)) {
                events.push({ ms: clock, playerId, kind: "hero", id, name: heroName(id), heroId: id });
              }
              continue;
            }
            // 只有 0x10（无目标）才是学技能；带目标的是释放技能
            if (kind === "hero_skill" && action.id !== 0x10) continue;
            events.push({
              ms: clock,
              playerId,
              kind,
              id,
              name: nameOf(id),
              heroId: kind === "hero_skill" ? abilityToHero[id] : undefined,
              pos: targetOf(action),
              placed: action.id === 0x11 && kind === "building",
            });
          }

          if (action.id === 0x13) {
            events.push({
              ms: clock,
              playerId,
              kind: "item_give",
              id: "item_give",
              name: "物品交给单位（物品 ID 未知）",
              pos: targetOf(action),
            });
          }

          if (action.id === 0x1c) {
            events.push({
              ms: clock,
              playerId,
              kind: "item_ground",
              id: "item_ground",
              name: "点选地面物品（疑似掉落物，ID 未知）",
            });
          }

          if (action.id === 0x1d) {
            events.push({
              ms: clock,
              playerId,
              kind: "revive_cancel",
              id: "revive_cancel",
              name: "取消英雄复活（英雄已阵亡）",
            });
          }
        }
      }
      return;
    }

    if (block.id === 0x20) {
      const player = parser.players[block.playerId];
      events.push({
        ms: clock,
        playerId: block.playerId,
        kind: "chat",
        id: "chat",
        name: player?.name ?? `player${block.playerId}`,
        text: block.message,
      });
      return;
    }

    if (block.id === 0x17) {
      const player = parser.players[block.playerId];
      events.push({
        ms: clock,
        playerId: block.playerId,
        kind: "leave",
        id: "leave",
        name: player?.name ?? `player${block.playerId}`,
        text: `${block.result ?? ""} ${block.reason ?? ""}`.trim(),
      });
    }
  });

  const output = await parser.parse(buffer);

  const heroesByPlayer = new Map<number, Map<string, HeroInfo>>();
  for (const event of events) {
    if ((event.kind !== "hero_skill" && event.kind !== "hero") || !event.heroId) continue;
    let heroes = heroesByPlayer.get(event.playerId);
    if (!heroes) {
      heroes = new Map();
      heroesByPlayer.set(event.playerId, heroes);
    }
    let hero = heroes.get(event.heroId);
    if (!hero) {
      hero = { id: event.heroId, name: heroName(event.heroId), level: 0, skills: {}, skillOrder: [] };
      heroes.set(event.heroId, hero);
    }
    if (event.kind === "hero") {
      if (hero.summonMs === undefined) hero.summonMs = event.ms;
      continue;
    }
    hero.skills[event.name] = (hero.skills[event.name] ?? 0) + 1;
    hero.skillOrder.push({ ms: event.ms, id: event.id, name: event.name });
    hero.level = hero.skillOrder.length;
  }

  const durationMs = output.duration || clock;

  const players: PlayerInfo[] = Object.values(parser.players).map((raw) => {
    const player = raw as unknown as {
      id: number;
      name: string;
      teamid: number;
      race: string;
      raceDetected?: string;
      apm?: number;
      actions?: Record<string, unknown> & { timed?: number[] };
      heroes?: { id: string; level: number }[];
    };
    const heroes = [...(heroesByPlayer.get(player.id)?.values() ?? [])];
    for (const hero of heroes) {
      const fromParser = player.heroes?.find((h) => h.id === hero.id);
      if (fromParser && fromParser.level > 0) hero.level = fromParser.level;
    }
    heroes.sort((a, b) => (a.summonMs ?? a.skillOrder[0]?.ms ?? 0) - (b.summonMs ?? b.skillOrder[0]?.ms ?? 0));

    // APM 与操作构成直接用 w3gjs 的统计（它按 APM 口径过滤过鼠标移动等噪音）
    const actionCounts: Record<string, number> = {};
    for (const [key, value] of Object.entries(player.actions ?? {})) {
      if (key === "timed" || typeof value !== "number") continue;
      actionCounts[key] = value;
    }
    const timed = (player.actions?.timed ?? []).map((value) => Math.round(value));
    const timedAvg = timed.length ? Math.round(timed.reduce((sum, v) => sum + v, 0) / timed.length) : 0;

    return {
      id: player.id,
      name: player.name,
      team: player.teamid,
      race: player.raceDetected || player.race,
      apm: Math.round(player.apm ?? timedAvg),
      apmPerMinute: timed,
      actionCounts,
      heroes,
    };
  });

  const deduped = dedupeBuildings(events).sort((a, b) => a.ms - b.ms);

  return {
    file,
    meta: {
      map: output.map.file,
      version: output.version,
      buildNumber: output.buildNumber,
      durationMs,
      matchup: output.matchup,
      winningTeam: output.winningTeamId,
      gameType: parser.gametype,
      observers: output.observers ?? [],
    },
    players,
    events: deduped,
  };
}

export function findPlayer(replay: Replay, needle: string): PlayerInfo | undefined {
  const lower = needle.toLowerCase();
  return replay.players.find((p) => p.name.toLowerCase().includes(lower));
}

export function opponentsOf(replay: Replay, me: PlayerInfo): PlayerInfo[] {
  return replay.players.filter((p) => p.team !== me.team);
}
