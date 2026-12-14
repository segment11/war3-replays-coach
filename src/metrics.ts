import type { PlayerInfo, Replay } from "./types.js";
import {
  ALTAR_IDS,
  NE_COMBAT_UPGRADE_IDS,
  NE_TECH_UNIT_NAMES,
  PRODUCTION_IDS,
  SHOP_IDS,
  SUPPLY_IDS,
  TECH_BUILDING_IDS,
  TIER2_IDS,
  TIER3_IDS,
  TOWER_IDS,
  WORKER_IDS,
  countOrders,
  distinctHeroSummons,
  expansionOrders,
  firstOrderMs,
} from "./war3data.js";

export interface KeyMetrics {
  durationMs: number;
  apm: number;
  heroSummonMs?: number;
  secondHeroMs?: number;
  tier2Ms?: number;
  tier3Ms?: number;
  firstTechUnitMs?: number;
  wellsBeforeTier2?: number;
  wellsTotal: number;
  production: number;
  techBuildings: number;
  upgrades: number;
  combatUpgrades: number;
  towers: number;
  shops: number;
  expansions: number;
  heroes: number;
  altars: number;
  skillPoints: number;
  workers: number;
  armyOrders: number;
  items: number;
}

/** 一局里我方的关键 timing 与投入结构，用于入库和跨局统计 */
export function keyMetrics(replay: Replay, me: PlayerInfo): KeyMetrics {
  const events = replay.events.filter((e) => e.playerId === me.id);
  const tier2Ms = firstOrderMs(events, me.id, TIER2_IDS);
  const heroEvents = distinctHeroSummons(events, me.id);
  const techUnit = events.find((e) => e.kind === "unit" && NE_TECH_UNIT_NAMES.has(e.name));
  const armyOrders = events.filter((e) => e.kind === "unit" && !WORKER_IDS.has(e.id)).length;

  return {
    durationMs: replay.meta.durationMs,
    apm: me.apm,
    heroSummonMs: heroEvents[0]?.ms,
    secondHeroMs: heroEvents[1]?.ms,
    tier2Ms,
    tier3Ms: firstOrderMs(events, me.id, TIER3_IDS),
    firstTechUnitMs: techUnit?.ms,
    wellsBeforeTier2: tier2Ms === undefined ? undefined : countOrders(events, me.id, SUPPLY_IDS, tier2Ms),
    wellsTotal: countOrders(events, me.id, SUPPLY_IDS),
    production: countOrders(events, me.id, PRODUCTION_IDS),
    techBuildings: countOrders(events, me.id, TECH_BUILDING_IDS),
    upgrades: events.filter((e) => e.kind === "upgrade").length,
    combatUpgrades: events.filter((e) => e.kind === "upgrade" && NE_COMBAT_UPGRADE_IDS.has(e.id)).length,
    towers: countOrders(events, me.id, TOWER_IDS),
    shops: countOrders(events, me.id, SHOP_IDS),
    expansions: expansionOrders(events, me.id).length,
    heroes: heroEvents.length,
    skillPoints: events.filter((e) => e.kind === "hero_skill").length,
    workers: events.filter((e) => e.kind === "unit" && WORKER_IDS.has(e.id)).length,
    armyOrders,
    items: events.filter((e) => e.kind === "item").length,
    altars: countOrders(events, me.id, ALTAR_IDS),
  };
}

export function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}
