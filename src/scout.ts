import type { PlayerInfo, Replay } from "./types.js";
import {
  PRODUCTION_IDS,
  TIER2_IDS,
  TIER3_IDS,
  TOWER_IDS,
  WORKER_IDS,
  distinctHeroSummons,
  expansionOrders,
} from "./war3data.js";

export type ScoutPhaseId = "opening" | "tier2" | "tier3" | "mid";

export interface ScoutPhase {
  id: ScoutPhaseId;
  fromMs: number;
  toMs: number;
  items: string[];
  why: string;
}

/** 复盘用的侦察窗口：当时该看什么，以及为什么值得看 */
export const SCOUT_PHASES: ScoutPhase[] = [
  {
    id: "opening",
    fromMs: 90_000,
    toMs: 150_000,
    items: ["对手英雄在哪", "有没有开矿"],
    why: "决定我方英雄是骚扰还是练级",
  },
  {
    id: "tier2",
    fromMs: 180_000,
    toMs: 240_000,
    items: ["升二本了吗", "有几个兵营 / 战争古树"],
    why: "二本快 + 兵营少 = 科技路线，可以直接跳科技",
  },
  {
    id: "tier3",
    fromMs: 330_000,
    toMs: 390_000,
    items: ["升三本了吗", "有没有分矿", "有几座塔"],
    why: "速三本 / 扩张 / 龟缩塔防，三种应对完全不同",
  },
  {
    id: "mid",
    fromMs: 480_000,
    toMs: 540_000,
    items: ["主力兵种", "对手英雄几级"],
    why: "决定出什么克制兵种、要不要转型",
  },
];

export type RouteKind = "速三本" | "科技路线" | "扩张" | "龟缩塔防" | "快攻" | "未知";

export interface RouteVerdict {
  route: RouteKind;
  confidence: "高" | "中" | "低";
  evidence: string[];
}

export interface RouteSignals {
  tier2Ms?: number;
  tier3Ms?: number;
  /** 以下四项都是「截至 asOfMs」的累计订单数 */
  production?: number;
  towers?: number;
  expansions?: number;
  army?: number;
  asOfMs?: number;
}

const fmt = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function routeFromSignals(signals: RouteSignals): RouteVerdict {
  const evidence: string[] = [];
  const asOf = signals.asOfMs !== undefined ? `（截至 ${fmt(signals.asOfMs)}）` : "";
  const fastT3 = signals.tier3Ms !== undefined && signals.tier3Ms <= 8 * 60_000;
  const fastT2 = signals.tier2Ms !== undefined && signals.tier2Ms <= 3.5 * 60_000;
  const lowProduction = signals.production !== undefined && signals.production <= 1;
  const turtle = signals.towers !== undefined && signals.towers >= 2;
  const expand = signals.expansions !== undefined && signals.expansions >= 1;
  const heavyArmy = signals.army !== undefined && signals.army >= 8;

  if (signals.tier2Ms !== undefined) evidence.push(`二本 ${fmt(signals.tier2Ms)}`);
  if (signals.tier3Ms !== undefined) evidence.push(`三本 ${fmt(signals.tier3Ms)}`);
  if (signals.production !== undefined) evidence.push(`产能建筑 ${signals.production} 座${asOf}`);
  if (signals.towers !== undefined) evidence.push(`防御塔 ${signals.towers} 座${asOf}`);
  if (signals.expansions !== undefined) evidence.push(`分矿 ${signals.expansions}${asOf}`);
  if (signals.army !== undefined) evidence.push(`战斗单位订单 ${signals.army}${asOf}`);

  const provided = [
    signals.tier2Ms,
    signals.tier3Ms,
    signals.production,
    signals.towers,
    signals.expansions,
    signals.army,
  ].filter((value) => value !== undefined).length;

  let route: RouteKind = "未知";
  if (fastT3) {
    route = "速三本";
    evidence.push("三本 ≤ 08:00");
  } else if (fastT2 && lowProduction) {
    route = "科技路线";
    evidence.push("二本早且产能建筑少");
  } else if (expand) {
    route = "扩张";
  } else if (turtle) {
    route = "龟缩塔防";
  } else if (heavyArmy && !fastT2) {
    route = "快攻";
  }

  const confidence = route === "未知" ? "低" : provided >= 4 ? "高" : provided >= 2 ? "中" : "低";
  if (route === "未知") evidence.push("信号不足以判路线");
  return { route, confidence, evidence };
}

export interface OpponentTruth {
  atMs: number;
  tier2Ms?: number;
  tier3Ms?: number;
  production: number;
  towers: number;
  ziggurats: number;
  expansions: number;
  armyOrders: number;
  units: Record<string, number>;
  heroes: number;
}

/** 回放全图视角下，对手在某一时刻的真实状态 */
export function truthAt(replay: Replay, opponent: PlayerInfo, atMs: number): OpponentTruth {
  const events = replay.events.filter((e) => e.playerId === opponent.id && e.ms <= atMs);
  const firstId = (ids: Set<string>): number | undefined =>
    events.find((e) => e.kind === "building" && ids.has(e.id))?.ms;
  const count = (ids: Set<string>): number =>
    events.filter((e) => e.kind === "building" && ids.has(e.id)).length;
  const units: Record<string, number> = {};
  let armyOrders = 0;
  for (const event of events) {
    if (event.kind !== "unit") continue;
    units[event.name] = (units[event.name] ?? 0) + 1;
    if (!WORKER_IDS.has(event.id)) armyOrders += 1;
  }
  return {
    atMs,
    tier2Ms: firstId(TIER2_IDS),
    tier3Ms: firstId(TIER3_IDS),
    production: count(PRODUCTION_IDS),
    towers: count(TOWER_IDS),
    ziggurats: count(new Set(["uzig"])),
    expansions: expansionOrders(events, opponent.id).length,
    armyOrders,
    units,
    heroes: distinctHeroSummons(events, opponent.id, atMs).length,
  };
}

export function signalsFromTruth(truth: OpponentTruth): RouteSignals {
  return {
    tier2Ms: truth.tier2Ms,
    tier3Ms: truth.tier3Ms,
    production: truth.production,
    towers: truth.towers,
    expansions: truth.expansions,
    army: truth.armyOrders,
    asOfMs: truth.atMs,
  };
}

/** 复盘用：每个侦察窗口当时的真值与路线判断 */
export function scoutWindows(replay: Replay, me: PlayerInfo): string[] {
  const opponent = replay.players.find((p) => p.team !== me.team);
  if (!opponent) return [];
  const lines: string[] = [];
  for (const phase of SCOUT_PHASES) {
    if (phase.fromMs > replay.meta.durationMs) continue;
    const at = Math.min(phase.toMs, replay.meta.durationMs);
    const truth = truthAt(replay, opponent, at);
    const verdict = routeFromSignals(signalsFromTruth(truth));
    const units = Object.entries(truth.units)
      .filter(([name]) => !["小精灵", "苦工", "农民", "侍僧"].includes(name))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => `${name}×${count}单`)
      .join(" ");
    lines.push(
      `- ${phase.id} 窗口 ${fmt(phase.fromMs)}-${fmt(at)}${
        at < phase.toMs ? "（被对局时长截断）" : ""
      }（该看: ${phase.items.join(" / ")}）→ 真值: 二本${truth.tier2Ms !== undefined ? fmt(truth.tier2Ms) : "未升"} 三本${truth.tier3Ms !== undefined ? fmt(truth.tier3Ms) : "未升"} 产能建筑${truth.production} 防御塔${truth.towers} 分矿${truth.expansions} 英雄${truth.heroes}；主力订单: ${units || "无"}；此时对手路线应判为「${verdict.route}」（置信度${verdict.confidence}，依据: ${verdict.evidence.join("；")}）`,
    );
  }
  return lines;
}
