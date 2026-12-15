import { evaluateGates, renderGateTable, type GateResult } from "./gates.js";
import { fmtTime, raceName } from "./ids.js";
import { handoverEvents, itemEvents, type ItemEvent } from "./items.js";
import { keyMetrics, type KeyMetrics } from "./metrics.js";
import { hasUnreliableData, isOneVsOne, opponentsOf } from "./replay.js";
import { scoutWindows } from "./scout.js";
import { renderFullTimeline } from "./state.js";
import type { AskState } from "./ask.js";
import type { SampleEntry } from "./samples.js";
import type { PlayerInfo, Replay } from "./types.js";

export interface DumpSide {
  name: string;
  race: string;
  apm: number;
  metrics: KeyMetrics;
  items: ItemEvent[];
  handovers: { ms: number; kind: string }[];
}

export interface ReplayDump {
  /** 紧凑原始事件，便于核对可疑结论 */
  events: {
    ms: number;
    playerId: number;
    kind: string;
    id: string;
    name: string;
    heroId?: string;
    pos?: [number, number];
  }[];
  file: string;
  map: string;
  version: string;
  durationMs: number;
  matchup: string;
  result: "win" | "loss" | "unknown";
  me: DumpSide;
  opponents: DumpSide[];
  gates: GateResult[];
  scoutWindows: string[];
  timeline: string;
  /** w3gjs 解析告警条数；>0 说明可能有命令块被丢弃 */
  parseWarnings: number;
  commandBlocks: number;
  /** 告警过多时为 false：订单数据不可信，门槛判定不可靠 */
  dataReliable: boolean;
  oneVsOne: boolean;
}

/** 无 LLM 的结构化复盘素材：agent 读它自己写报告 */
export function buildDump(replay: Replay, me: PlayerInfo, hideOpponent = false): ReplayDump {
  const side = (player: PlayerInfo): DumpSide => ({
    name: player.name,
    race: raceName(player.race),
    apm: player.apm,
    metrics: keyMetrics(replay, player),
    items: itemEvents(replay, player),
    handovers: handoverEvents(replay, player).map((e) => ({ ms: e.ms, kind: e.kind })),
  });

  return {
    events: replay.events.map((e) => ({
      ms: e.ms,
      playerId: e.playerId,
      kind: e.kind,
      id: e.id,
      name: e.name,
      heroId: e.heroId,
      pos: e.pos,
    })),
    file: replay.file,
    map: replay.meta.map,
    version: replay.meta.version,
    durationMs: replay.meta.durationMs,
    matchup: replay.meta.matchup,
    result:
      replay.meta.winningTeam < 0 ? "unknown" : replay.meta.winningTeam === me.team ? "win" : "loss",
    me: side(me),
    opponents: hideOpponent ? [] : opponentsOf(replay, me).map(side),
    gates: evaluateGates(replay, me, hideOpponent),
    scoutWindows: hideOpponent ? [] : scoutWindows(replay, me),
    timeline: renderFullTimeline(replay, me, hideOpponent),
    parseWarnings: replay.meta.parseWarnings,
    commandBlocks: replay.meta.commandBlocks,
    dataReliable: !hasUnreliableData(replay),
    oneVsOne: isOneVsOne(replay),
  };
}

const fmtOrDash = (ms: number | undefined): string => (ms === undefined ? "—" : fmtTime(ms));

/** 数据完整性 / 适用性提示：必须放在报告最前面，agent 看到就不要相信门槛结论 */
const dataWarnings = (dump: ReplayDump): string[] => {
  const lines: string[] = [];
  if (!dump.dataReliable) {
    lines.push(
      `> ⚠️ 数据不完整：w3gjs 解析告警 ${dump.parseWarnings} 条（命令块 ${dump.commandBlocks}），部分订单被丢弃，门槛判定与 timing 都不可靠，不要据此下结论。`,
      "",
    );
  } else if (dump.parseWarnings > 0) {
    lines.push(`> ℹ️ 解析告警 ${dump.parseWarnings} 条（命令块 ${dump.commandBlocks}），数据基本完整。`, "");
  }
  if (!dump.oneVsOne) {
    lines.push("> ℹ️ 非 1v1 对局：门槛清单只适用于 1v1，侦察窗口与对手分析也可能不准确。", "");
  }
  return lines;
};

const metricLine = (m: KeyMetrics): string =>
  [
    `英雄召唤 ${fmtOrDash(m.heroSummonMs)}`,
    `第二英雄 ${fmtOrDash(m.secondHeroMs)}`,
    `二本 ${fmtOrDash(m.tier2Ms)}`,
    `三本 ${fmtOrDash(m.tier3Ms)}`,
    `首个科技兵 ${fmtOrDash(m.firstTechUnitMs)}`,
    `井 ${m.wellsTotal}（二本前 ${m.wellsBeforeTier2 ?? "—"}）`,
    `分矿 ${m.expansions}`,
    `科技建筑 ${m.techBuildings}`,
    `科技研究 ${m.upgrades}（攻防 ${m.combatUpgrades}）`,
    `防御塔 ${m.towers}`,
    `战斗单位订单 ${m.armyOrders}`,
    `物品订单 ${m.items}`,
    `APM ${m.apm}`,
  ].join(" | ");

const itemLine = (items: ItemEvent[]): string =>
  items.length ? items.map((i) => `${fmtTime(i.ms)}${i.name}`).join(" ") : "（无）";

const askSection = (state?: AskState): string[] => {
  if (!state) return [];
  const asked = Object.keys(state.askedTopics);
  const answered = state.answers;
  if (asked.length === 0 && answered.length === 0) return [];
  const lines = ["## 复盘追问状态（本局）", ""];
  lines.push(
    `- 已问过但未回答: ${asked.filter((t) => !answered.some((a) => a.topic === t)).join("、") || "（无）"}`,
  );
  lines.push(`- 已问过的原话: ${state.askedTexts.join("；") || "（无）"}`);
  lines.push(
    `- 玩家已回答: ${answered.map((a) => `${a.question} → ${a.answer}`).join("；") || "（无）"}`,
  );
  lines.push("- 不要再问已经问过的问题；玩家已回答的信息优先于推测。", "");
  return lines;
};

export function renderDump(
  dump: ReplayDump,
  profile?: string,
  askState?: AskState,
  sample?: SampleEntry,
): string {
  const result = dump.result === "win" ? "我方胜" : dump.result === "loss" ? "对手胜" : "未知";
  const parts: string[] = [];
  parts.push(
    `# ${dump.file} — ${dump.matchup} — ${result}`,
    "",
    `- 地图: ${dump.map} | 版本: ${dump.version} | 时长: ${fmtTime(dump.durationMs)}`,
    `- 我方: ${dump.me.name}（${dump.me.race}）APM ${dump.me.apm}`,
    ...dump.opponents.map((o) => `- 对手: ${o.name}（${o.race}）APM ${o.apm}`),
    "",
    ...dataWarnings(dump),
    "## 门槛判定（代码计算，权威；复盘时原样照抄，不要自己改判）",
    "",
    renderGateTable(dump.gates),
    "",
    "说明: 「不适用」= 该门槛的前置条件未满足（例如未升二本、或对局时长不足以判定）；「ℹ️ 观察项」= 只给数据、不判对错（大样本里与胜负无相关性）；暗夜门槛只对暗夜生效。",
    "",
    "## 关键 timing",
    "",
    `- 我方: ${metricLine(dump.me.metrics)}`,
    ...dump.opponents.map((o) => `- 对手 ${o.name}: ${metricLine(o.metrics)}`),
    "",
    "## 侦察窗口真值（回放全图视角；路线由代码判定，照抄，不要自己改判）",
    "",
    dump.scoutWindows.length ? dump.scoutWindows.join("\n") : "（迷雾视角，无对手数据）",
    "",
    "## 物品时间线（订单无法区分购买与使用；交接 / 地面物品事件不带物品 ID）",
    "",
    `- 我方: ${itemLine(dump.me.items)}`,
    ...dump.opponents.map((o) => `- 对手 ${o.name}: ${itemLine(o.items)}`),
    "",
    "## 完整订单时间线",
    "",
    "```",
    dump.timeline,
    "```",
  );
  if (sample) {
    parts.push(
      "",
      "## 循环性警告",
      "",
      `本局就是知识库 9 局样本之一（${sample.label}，样本文件 ${sample.file}）。`,
      "引用证据表、历史画像、物品参考表里来自本局的数字去评价本局属于循环论证，必须在报告里标注。",
    );
  }
  parts.push(...askSection(askState));
  if (profile?.trim()) {
    parts.push("", "## 历史画像（跨局统计）", "", profile.trim());
  }
  parts.push(
    "",
    "## 口径备注",
    "",
    "- 分矿按位置判定：离主基地（以祭坛位置为准）超过 1500 的基地建筑订单才算分矿；同一处重复下单只算一处。",
    "- 订单 ≠ 完成：数量都是下单数，不代表造完或还活着。",
  );
  return parts.join("\n");
}
