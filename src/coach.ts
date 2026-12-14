import {
  acceptQuestion,
  normalizeQuestion,
  normalizeQuestions,
  questionIsUseful,
  recordQuestion,
  unansweredTopics,
  type Answer,
  type AskState,
  type DataFilterContext,
  type Question,
} from "./ask.js";
import { evaluateGates, renderGateTable } from "./gates.js";
import { baseName, raceName, raceRoster } from "./ids.js";
import { loadKnowledge } from "./knowledge.js";
import { chat, type ChatMessage } from "./llm.js";
import { scoutWindows } from "./scout.js";
import { renderFullTimeline } from "./state.js";
import type { PlayerInfo, Replay } from "./types.js";

export interface CoachContext {
  meRace: string;
  meRaceCode: string;
  opponentRaces: string[];
  hideOpponent: boolean;
}

export function contextFor(replay: Replay, me: PlayerInfo, hideOpponent = false): CoachContext {
  return {
    meRace: raceName(me.race),
    meRaceCode: me.race,
    opponentRaces: hideOpponent
      ? []
      : replay.players.filter((p) => p.team !== me.team).map((p) => raceName(p.race)),
    hideOpponent,
  };
}

/** 运行时拼装：种族约束 + 可用清单（来自 w3gjs mappings）+ 知识库 [prompt] 段 + 历史画像 */
function basePrompt(context: CoachContext, profile?: string): string {
  const opponents = context.hideOpponent
    ? "对手种族未知（迷雾模式，禁止猜测对手种族和科技）"
    : context.opponentRaces.join("、") || "无";
  const roster = raceRoster(context.meRaceCode);
  const rosterText = roster.units.length
    ? `\n【${context.meRace}】可用清单（建议只能从这里选，不要编造）:\n单位: ${roster.units.join("、")}\n建筑: ${roster.buildings.join("、")}\n科技: ${roster.upgrades.join("、")}`
    : "";
  const raceRule = `## 种族约束（硬性）
- 玩家种族: ${context.meRace}；对手: ${opponents}。
- 只能建议玩家建造/训练/购买【${context.meRace}】自己的建筑、单位、物品；绝不能建议对手种族或其他种族的建筑/单位。
- 讨论英雄时只使用数据里实际出现的英雄与技能。${rosterText}`;
  const history = profile?.trim()
    ? `\n\n## 你的历史画像（来自本地数据库，跨局统计，优先用于指出反复出现的问题）\n${profile.trim()}`
    : "";
  return `${raceRule}\n\n${loadKnowledge().prompt}${history}`;
}

/** 把「已问未答 / 玩家已答」喂回模型，避免重复追问并让结论用上补充信息 */
function askContext(state: AskState): string {
  const pending = unansweredTopics(state);
  const lines: string[] = [];
  lines.push(`已问过但玩家未回答的话题: ${pending.length ? pending.join("、") : "（无）"}`);
  lines.push(
    `玩家已提供的信息: ${
      state.answers.length ? state.answers.map((a) => `${a.question} → ${a.answer}`).join("；") : "（无）"
    }`,
  );
  return lines.join("\n");
}

const JSON_RULE = `输出必须是严格 JSON，不要代码块、不要多余文字。`;

function parseJsonObject(text: string): Record<string, unknown> | null {
  const stripped = text.replace(/```(?:json)?/g, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(stripped.slice(start, end + 1));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function parseJsonArray(text: string): unknown[] | null {
  const stripped = text.replace(/```(?:json)?/g, "").trim();
  const start = stripped.indexOf("[");
  const end = stripped.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(stripped.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const answersBlock = (answers: Answer[]): string =>
  answers.length
    ? `\n\n玩家补充信息（优先于推测）:\n${answers.map((a) => `- ${a.question} → ${a.answer}`).join("\n")}`
    : "";

export function rosterNames(raceCode: string): string[] {
  const roster = raceRoster(raceCode);
  return [...roster.units, ...roster.buildings, ...roster.upgrades];
}

/** 追问的数据侧过滤上下文：订单里没有 / 已确认完成的东西不值得问 */
export function dataFilterFor(replay: Replay, me: PlayerInfo): DataFilterContext {
  const orders = replay.events.filter(
    (event) =>
      event.playerId === me.id &&
      (event.kind === "building" ||
        event.kind === "unit" ||
        event.kind === "upgrade" ||
        event.kind === "item"),
  );
  const heroSummoned = replay.events.some((event) => event.playerId === me.id && event.kind === "hero");
  return {
    roster: rosterNames(me.race),
    myOrders: orders.map((event) => ({ name: event.name, ms: event.ms, kind: event.kind })),
    confirmedComplete: heroSummoned ? ["祭坛"] : [],
  };
}

export async function review(
  replay: Replay,
  me: PlayerInfo,
  hideOpponent = false,
  answers: Answer[] = [],
  profile?: string,
): Promise<string> {
  const timeline = renderFullTimeline(replay, me, hideOpponent);
  const windows = hideOpponent ? [] : scoutWindows(replay, me);
  const gates = evaluateGates(replay, me, hideOpponent);
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${basePrompt(contextFor(replay, me, hideOpponent), profile)}

任务: 对这局**已经打完**的录像做赛后复盘。输出「复盘清单 + 可复用知识」，不要写散文长文。
格式（Markdown）:
## 本局结论
1-2 句，胜负的关键原因；因果不确定时标注「推测」。

## 门槛自检
逐行照抄下方「门槛判定（代码计算，权威）」那张表：门槛编号、结果、证据三列原样输出，不要改写、不要合并、不要引用知识库里的门槛定义表。
表格下面用 2-4 句解释最严重的 1-2 个违反项说明了什么。

## 最该改的 3 条
每条格式: 「触发时间 → 当时应该做什么」，必须是玩家种族能做到的事；用过去时描述这局，不要写成实时指令。

## 侦察窗口与对手路线
逐个窗口写: 当时对手的真实状态 → 这说明对手是什么路线 → 我方当时应该做什么。

## 物品节奏
按「物品节奏与购买建议」对比样本基准，指出缺什么、什么时候该补。
只能引用知识库给出的基准数字，不要编造首购时间或「必出」结论；不要断言买不买得起。

## 可复用知识
2-4 条，形式: 「如果看到 X，就做 Y，最晚 Z」。`,
    },
    {
      role: "user",
      content: `这局录像的数据:\n\n${timeline}\n\n门槛判定（代码计算，权威）:\n${renderGateTable(gates)}\n\n侦察窗口真值（回放全图视角）:\n${windows.join("\n") || "（无）"}${answersBlock(answers)}`,
    },
  ];
  return chat(messages, { temperature: 0.4, maxTokens: 1800 });
}

/** 复盘后批量追问：只问能改变「最该改的 3 条」的问题 */
export async function reviewQuestions(
  replay: Replay,
  me: PlayerInfo,
  report: string,
  state: AskState,
  profile?: string,
): Promise<Question[]> {
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${basePrompt(contextFor(replay, me), profile)}

任务: 复盘追问。看完复盘报告后，列出最多 5 个「玩家能一句话回答、且答案会改变结论」的澄清问题。
严格遵守知识库「复盘追问规则」；不要问录像里已有的事实。
${JSON_RULE}
格式: [{"topic":"稳定英文标识","text":"≤12 字问题","assumption":"玩家不回答时的默认假设"}]
如果没有值得问的，返回 []。`,
    },
    { role: "user", content: `复盘报告:\n${report}\n\n${askContext(state)}` },
  ];
  const answer = await chat(messages, { temperature: 0.3, maxTokens: 600 });
  const questions = normalizeQuestions(parseJsonArray(answer) ?? []);
  const filter = dataFilterFor(replay, me);
  return questions.filter(
    (q) => !state.answers.some((a) => a.topic === q.topic) && questionIsUseful(q, filter).ok,
  );
}

export interface Dialogue {
  history: ChatMessage[];
}

export interface ChatResult {
  reply: string;
  question: Question | null;
}

/** 录像问答：只根据这局录像回答玩家问题，不做实时对局指导 */
export async function ask(
  dialogue: Dialogue,
  question: string,
  data: string,
  context: CoachContext,
  state: AskState,
  profile?: string,
): Promise<ChatResult> {
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${basePrompt(context, profile)}

任务: 录像问答。玩家针对这局**已经打完**的录像提问，你根据录像数据回答。
回答要求: 中文，2-4 句，直接给结论和依据（引用时间戳）；不要长篇大论，不要复述整份数据。
如果玩家问的是「现在这局该怎么打」这类实时问题，说明本工具只做录像复盘，请他打完再分析。
如果「复盘追问规则」触发，可以附 1 个问题（≤12 字 + 默认假设）；同一句话不要问第二次。
玩家可能不会直接回答你的追问；如果他回答了，你会从对话历史里看到。
${JSON_RULE}
格式: {"reply":"给玩家的话","question":{"topic":"稳定英文标识","text":"问题","assumption":"默认假设"} 或 null}`,
    },
    ...dialogue.history,
    { role: "user", content: `参考数据:\n${data}\n\n${askContext(state)}\n\n玩家问: ${question}` },
  ];
  const answer = await chat(messages, { temperature: 0.5, maxTokens: 800 });
  const parsed = parseJsonObject(answer);
  const reply =
    typeof parsed?.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : answer.trim();

  let asked: Question | null = null;
  const candidate = normalizeQuestion(parsed?.question);
  if (candidate && acceptQuestion(state, candidate).ok) {
    recordQuestion(state, candidate);
    asked = candidate;
  }
  dialogue.history.push({ role: "user", content: question }, { role: "assistant", content: reply });
  return { reply, question: asked };
}

export { baseName };
