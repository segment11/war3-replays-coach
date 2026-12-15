import { fmtTime } from "./ids.js";
import { hasUnreliableData, isOneVsOne } from "./replay.js";
import type { GameEvent, PlayerInfo, Replay } from "./types.js";
import {
  KEY_UNIT_IDS,
  NE_COMBAT_UPGRADE_IDS,
  NE_TECH_UNIT_IDS,
  SUPPLY_IDS,
  TECH_BUILDING_IDS,
  TIER2_IDS,
  TIER3_IDS,
  TOWER_IDS,
  WORKER_IDS,
  distinctHeroSummons,
  expansionOrders,
} from "./war3data.js";

export type GateStatus = "pass" | "fail" | "warn" | "na" | "info";

export interface GateResult {
  gate: string;
  status: GateStatus;
  evidence: string;
}

const MIN = 60_000;

/** 门槛阈值：与 reference/knowledge.md 的「暗夜门槛速查」一一对应，改这里必须同步改那边 */
const G1_ALTAR_PASS = 15_000;
const G1_ALTAR_WARN = 45_000;
const G1_GAP_PASS = 90_000;
const G1_GAP_WARN = 150_000;
const G2_PASS = 270_000;
const G2_WARN = 330_000;
const G3_PASS = 480_000;
const G3_WARN = 570_000;
/** G5：90 秒内应对算及时（✅），90–180 秒算偏慢（⚠️），180 秒内完全没有才判 ❌。
 *  1,096 局 1.27 基准样本里，被判「90 秒内没应对」的触发有 81% 在 180 秒内补上了科技（中位延迟 149s）。 */
const G5_FAST = 90_000;
const G5_WINDOW = 180_000;
const G6_PASS = 180_000;
const G6_WARN = 300_000;
const G7_PASS = 390_000;
const G7_WARN = 480_000;
const G9_PASS = 480_000;
const G9_WARN = 600_000;

const RANK: Record<GateStatus, number> = { info: 0, na: 0, pass: 1, warn: 2, fail: 3 };
const worst = (...statuses: GateStatus[]): GateStatus =>
  statuses.reduce((a, b) => (RANK[b] > RANK[a] ? b : a));

const band = (ms: number, pass: number, warn: number): GateStatus =>
  ms <= pass ? "pass" : ms <= warn ? "warn" : "fail";

/**
 * 暗夜 1v1 门槛清单的**代码判定**。
 * 门槛由订单数据直接算，不交给模型打分——模型知道胜负，打分会有系统性偏差。
 * 判定规则与 reference/knowledge.md 的「暗夜 1v1 门槛清单」一一对应；改阈值时两边一起改。
 */
export function evaluateGates(replay: Replay, me: PlayerInfo, hideOpponent = false): GateResult[] {
  if (me.race !== "N") return [];

  if (!isOneVsOne(replay)) {
    const teams = new Set(replay.players.map((p) => p.team)).size;
    return [
      {
        gate: "—",
        status: "na",
        evidence: `非 1v1 对局（${replay.players.length} 名玩家 / ${teams} 队），门槛清单只适用于 1v1`,
      },
    ];
  }

  if (hasUnreliableData(replay)) {
    return [
      {
        gate: "—",
        status: "na",
        evidence: `录像解析不完整（w3gjs 告警 ${replay.meta.parseWarnings} 条 / 命令块 ${replay.meta.commandBlocks}），订单可能缺失，门槛判定不可靠`,
      },
    ];
  }

  const mine = replay.events.filter((e) => e.playerId === me.id);
  const opponent = replay.players.find((p) => p.team !== me.team);
  const theirs = opponent && !hideOpponent ? replay.events.filter((e) => e.playerId === opponent.id) : [];
  const duration = replay.meta.durationMs;

  const firstBuilding = (events: typeof mine, ids: Set<string>): number | undefined =>
    events.find((e) => e.kind === "building" && ids.has(e.id))?.ms;
  const countBuildings = (events: typeof mine, ids: Set<string>, untilMs = Number.MAX_SAFE_INTEGER): number =>
    events.filter((e) => e.kind === "building" && ids.has(e.id) && e.ms <= untilMs).length;

  const heroEvents = distinctHeroSummons(mine, me.id);
  const tier2Ms = firstBuilding(mine, TIER2_IDS);
  const tier3Ms = firstBuilding(mine, TIER3_IDS);
  const altarMs = firstBuilding(mine, new Set(["eate"]));
  const techUnits = mine.filter((e) => e.kind === "unit" && NE_TECH_UNIT_IDS.has(e.id));
  const firstTechUnit = techUnits[0];
  const techUnitKinds = new Set(techUnits.map((e) => e.name));
  const upgrades = mine.filter((e) => e.kind === "upgrade" && NE_COMBAT_UPGRADE_IDS.has(e.id));
  const supplyOrders = mine.filter((e) => e.kind === "building" && SUPPLY_IDS.has(e.id));
  const expansions = expansionOrders(mine, me.id);
  const armyOrders = mine.filter((e) => e.kind === "unit" && !WORKER_IDS.has(e.id));

  const results: GateResult[] = [];

  // G1 祭坛 / 英雄召唤 timing：**观察项**，不判 pass/warn/fail。
  // 1,096 局 1.27 基准样本里 pass 46% / fail 54%，晚开祭坛反而略高（多半是快矿或贪经济）。
  if (heroEvents.length === 0) {
    results.push({ gate: "G1", status: "info", evidence: "全程无英雄召唤订单（观察项）" });
  } else {
    const summon = heroEvents[0].ms;
    const gap = altarMs === undefined ? undefined : summon - altarMs;
    const altarText = altarMs === undefined ? "祭坛订单缺失" : `祭坛 ${fmtTime(altarMs)}`;
    const gapText = gap === undefined ? "间隔无法计算" : `间隔 ${Math.round(gap / 1000)}s`;
    const reference = `参考线: 祭坛 ≤00:15、间隔 ≤90s（${altarMs !== undefined && altarMs <= G1_ALTAR_PASS ? "祭坛达标" : "祭坛偏晚"}${gap !== undefined && gap <= G1_GAP_PASS ? "，间隔正常" : gap !== undefined ? "，间隔偏长" : ""}）`;
    results.push({
      gate: "G1",
      status: "info",
      evidence: `${altarText} → 英雄召唤 ${fmtTime(summon)}，${gapText}；${reference}`,
    });
  }

  // G2 二本 ≤ 04:30
  if (tier2Ms === undefined) {
    results.push({
      gate: "G2",
      status: duration >= G2_PASS ? "fail" : "na",
      evidence: `全程无二本订单（对局 ${fmtTime(duration)}）`,
    });
  } else {
    results.push({
      gate: "G2",
      status: band(tier2Ms, G2_PASS, G2_WARN),
      evidence: `二本 ${fmtTime(tier2Ms)}（门槛 ≤04:30）`,
    });
  }

  // G3 首个科技兵 ≤ 08:00
  if (!firstTechUnit) {
    results.push({
      gate: "G3",
      status: duration >= G3_PASS ? "fail" : "na",
      evidence: `全程无科技兵订单（对局 ${fmtTime(duration)}）`,
    });
  } else {
    results.push({
      gate: "G3",
      status: band(firstTechUnit.ms, G3_PASS, G3_WARN),
      evidence: `首个科技兵 ${firstTechUnit.name} ${fmtTime(firstTechUnit.ms)}（门槛 ≤08:00）`,
    });
  }

  // G4 至少 2 种科技兵
  if (techUnitKinds.size === 0) {
    results.push({ gate: "G4", status: duration >= G3_PASS ? "fail" : "na", evidence: "科技兵种类 0" });
  } else {
    results.push({
      gate: "G4",
      status: techUnitKinds.size >= 2 ? "pass" : "warn",
      evidence: `科技兵 ${techUnitKinds.size} 种: ${[...techUnitKinds].join("、")}`,
    });
  }

  // G5 对手二本 / 三本（必需）或关键兵种（辅助）出现后 90 秒内有针对性应对；
  // 触发时已经具备科技建筑 / 科技兵 / 攻防科技也算应对（状态判定，不只看窗口内的新订单）
  const tierTriggers = [
    { label: "二本", ms: firstBuilding(theirs, TIER2_IDS) },
    { label: "三本", ms: firstBuilding(theirs, TIER3_IDS) },
  ].filter((t): t is { label: string; ms: number } => t.ms !== undefined);
  const unitTriggers: { label: string; ms: number }[] = [];
  for (const event of theirs) {
    if (event.kind !== "unit" || !KEY_UNIT_IDS.has(event.id)) continue;
    if (unitTriggers.some((t) => t.label === event.name)) continue;
    unitTriggers.push({ label: event.name, ms: event.ms });
    if (unitTriggers.length >= 3) break;
  }
  if (tierTriggers.length === 0 && unitTriggers.length === 0) {
    results.push({ gate: "G5", status: "na", evidence: "对手全程未升二本 / 三本，也无关键兵种订单" });
  } else {
    const isResponse = (e: GameEvent): boolean =>
      (e.kind === "building" && TECH_BUILDING_IDS.has(e.id)) ||
      (e.kind === "unit" && NE_TECH_UNIT_IDS.has(e.id)) ||
      (e.kind === "upgrade" && NE_COMBAT_UPGRADE_IDS.has(e.id));
    type TriggerVerdict = { level: "ok" | "late" | "missed"; text: string };
    const describe = (trigger: { label: string; ms: number }, kind: string): TriggerVerdict => {
      const head = `对手${kind}${trigger.label} ${fmtTime(trigger.ms)}`;
      const response = mine.find((e) => e.ms >= trigger.ms && e.ms <= trigger.ms + G5_FAST && isResponse(e));
      if (response) {
        return { level: "ok", text: `${head} → 我方 ${fmtTime(response.ms)} ${response.name}` };
      }
      const already = mine.find((e) => e.ms <= trigger.ms && isResponse(e));
      if (already) {
        return { level: "ok", text: `${head} → 我方已具备 ${already.name} ${fmtTime(already.ms)}` };
      }
      const context = (): string => {
        const army = mine.filter(
          (e) => e.ms >= trigger.ms && e.ms <= trigger.ms + G5_WINDOW && e.kind === "unit" && !WORKER_IDS.has(e.id),
        ).length;
        const myTier2 = tier2Ms === undefined ? "未升" : fmtTime(tier2Ms);
        return `（窗口内战斗单位订单 ${army}；我方二本 ${myTier2}）`;
      };
      const slow = mine.find((e) => e.ms > trigger.ms + G5_FAST && e.ms <= trigger.ms + G5_WINDOW && isResponse(e));
      if (slow) {
        const gap = Math.round((slow.ms - trigger.ms) / 1000);
        return { level: "late", text: `${head} → 我方 ${fmtTime(slow.ms)} 才补 ${slow.name}（+${gap}s，门槛 ≤90s）${context()}` };
      }
      return { level: "missed", text: `${head} → 180 秒内无科技建筑 / 科技兵 / 攻防科技应对${context()}` };
    };
    const tierResults = tierTriggers.map((t) => describe(t, ""));
    const unitResults = unitTriggers.map((t) => describe(t, "关键兵种 "));
    const tierMissed = tierResults.filter((r) => r.level === "missed").length;
    const tierLate = tierResults.filter((r) => r.level === "late").length;
    const unitNotOk = unitResults.filter((r) => r.level !== "ok").length;
    const status: GateStatus = tierMissed > 0 ? "fail" : tierLate > 0 || unitNotOk > 0 ? "warn" : "pass";
    results.push({
      gate: "G5",
      status,
      evidence: [...tierResults, ...unitResults].map((r) => r.text).join("；"),
    });
  }

  // G6 二本后 3 分钟内具备产能 / 科技建筑
  if (tier2Ms === undefined) {
    results.push({ gate: "G6", status: "na", evidence: "未升二本，该门槛不适用" });
  } else {
    const techBuilding = mine.find((e) => e.kind === "building" && TECH_BUILDING_IDS.has(e.id));
    if (!techBuilding) {
      results.push({ gate: "G6", status: "fail", evidence: `二本 ${fmtTime(tier2Ms)}，全程无猎手大厅 / 知识古树 / 风之古树` });
    } else {
      const gap = techBuilding.ms - tier2Ms;
      results.push({
        gate: "G6",
        status: gap <= G6_PASS ? "pass" : gap <= G6_WARN ? "warn" : "fail",
        evidence:
          gap >= 0
            ? `二本 ${fmtTime(tier2Ms)} → ${techBuilding.name} ${fmtTime(techBuilding.ms)}（+${Math.round(gap / 1000)}s，门槛 ≤180s）`
            : `${techBuilding.name} ${fmtTime(techBuilding.ms)} 早于二本 ${fmtTime(tier2Ms)}，已具备`,
      });
    }
  }

  // G7 第二英雄 ≤ 06:30
  if (heroEvents.length < 2) {
    results.push({
      gate: "G7",
      status: duration >= G7_PASS ? "fail" : "na",
      evidence: `全程只有 ${heroEvents.length} 个英雄（对局 ${fmtTime(duration)}）`,
    });
  } else {
    const second = heroEvents[1].ms;
    results.push({
      gate: "G7",
      status: band(second, G7_PASS, G7_WARN),
      evidence: `第二英雄 ${heroEvents[1].name} ${fmtTime(second)}（门槛 ≤06:30）`,
    });
  }

  // G8 开矿：兵 ≥6 + 井 ≥3 是硬要求，塔是加分项（缺塔只判 ⚠️）
  if (expansions.length === 0) {
    results.push({ gate: "G8", status: "na", evidence: "全程未开矿" });
  } else {
    const details: string[] = [];
    let coreOk = 0;
    let towerOk = 0;
    for (const expansion of expansions) {
      const wells = countBuildings(mine, SUPPLY_IDS, expansion.ms);
      const army = armyOrders.filter((e) => e.ms <= expansion.ms).length;
      const tower = mine.find(
        (e) => e.kind === "building" && TOWER_IDS.has(e.id) && e.ms <= expansion.ms + 60_000,
      );
      const core = wells >= 3 && army >= 6;
      if (core) coreOk += 1;
      if (tower) towerOk += 1;
      const note = core ? (tower ? "" : "（缺塔）") : "（缺件）";
      details.push(
        `分矿 ${fmtTime(expansion.ms)}: 井${wells} 兵力订单${army} 塔${tower ? fmtTime(tower.ms) : "无"}${note}`,
      );
    }
    const allCore = coreOk === expansions.length;
    results.push({
      gate: "G8",
      status: allCore ? (towerOk === expansions.length ? "pass" : "warn") : coreOk > 0 ? "warn" : "fail",
      evidence: details.join("；"),
    });
  }

  // G9 08:00 前开始 ≥1 项攻防科技
  if (upgrades.length === 0) {
    results.push({
      gate: "G9",
      status: duration >= G9_PASS ? "fail" : "na",
      evidence: `全程无科技研究订单（对局 ${fmtTime(duration)}）`,
    });
  } else {
    const first = upgrades[0];
    results.push({
      gate: "G9",
      status: band(first.ms, G9_PASS, G9_WARN),
      evidence: `首项科技 ${first.name} ${fmtTime(first.ms)}（门槛 ≤08:00）`,
    });
  }

  // G10 月亮井数量：**观察项**，不判 pass/warn/fail。
  // 1,096 局 1.27 基准样本里 pass 48% / warn 45% / fail 47%，井数与胜负无相关性。
  const wellsTotal = supplyOrders.length;
  const wellsBy8 = supplyOrders.filter((e) => e.ms <= 8 * MIN).length;
  results.push({
    gate: "G10",
    status: "info",
    evidence: `井 全程${wellsTotal}，8:00 前 ${wellsBy8}（观察项；参考线 ≥5 / 8:00 前 ≥3）`,
  });

  // 三本信息只作为补充，不设门槛
  if (tier3Ms !== undefined) {
    results.push({ gate: "INFO", status: "na", evidence: `三本 ${fmtTime(tier3Ms)}` });
  }

  return results.filter((r) => r.gate !== "INFO");
}

const ICON: Record<GateStatus, string> = { pass: "✅", fail: "❌", warn: "⚠️", na: "不适用", info: "ℹ️ 观察项" };

export function renderGateTable(results: GateResult[]): string {
  if (results.length === 0) return "（该种族暂无门槛清单）";
  const lines = ["| 门槛 | 结果 | 证据 |", "|---|---|---|"];
  for (const result of results) {
    lines.push(`| ${result.gate} | ${ICON[result.status]} | ${result.evidence} |`);
  }
  return lines.join("\n");
}
