import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { baseName } from "./ids.js";

export interface Question {
  /** 稳定标识，用于去重与预算，如 intent / saw-tier2 / supply */
  topic: string;
  /** 问玩家的原话，≤12 字 */
  text: string;
  /** 玩家不回答时的默认假设 */
  assumption: string;
}

export interface Answer {
  topic: string;
  question: string;
  answer: string;
  atMs?: number;
}

export interface AskState {
  /** topic -> 已问次数 */
  askedTopics: Record<string, number>;
  /** 已问过的原话，避免模型换 topic 重复问同一句 */
  askedTexts: string[];
  answers: Answer[];
}

export const ASK_LIMITS = {
  /** 同一话题最多问几次 */
  maxPerTopic: 2,
};

export function createAskState(): AskState {
  return { askedTopics: {}, askedTexts: [], answers: [] };
}

export function topicBudgetLeft(state: AskState, topic: string): number {
  return ASK_LIMITS.maxPerTopic - (state.askedTopics[topic] ?? 0);
}

export function hasAnswered(state: AskState, topic: string): boolean {
  return state.answers.some((a) => a.topic === topic);
}

/** 机械层守卫：预算 + 是否已答。语义层（值不值得问）由知识库「复盘追问规则」交给模型判断。 */
export function acceptQuestion(state: AskState, question: Question): { ok: boolean; reason?: string } {
  if (hasAnswered(state, question.topic)) return { ok: false, reason: "该话题玩家已回答" };
  if (state.askedTexts.includes(question.text)) return { ok: false, reason: "这句话已经问过" };
  if (topicBudgetLeft(state, question.topic) <= 0) return { ok: false, reason: "该话题已问满次数" };
  return { ok: true };
}

export function recordQuestion(state: AskState, question: Question): void {
  state.askedTopics[question.topic] = (state.askedTopics[question.topic] ?? 0) + 1;
  if (!state.askedTexts.includes(question.text)) state.askedTexts.push(question.text);
}

export function recordAnswer(state: AskState, answer: Answer): void {
  const existing = state.answers.findIndex((a) => a.topic === answer.topic);
  if (existing >= 0) state.answers[existing] = answer;
  else state.answers.push(answer);
}

export function unansweredTopics(state: AskState): string[] {
  return Object.keys(state.askedTopics).filter((topic) => !hasAnswered(state, topic));
}

export function normalizeQuestion(raw: unknown): Question | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const text = typeof record.text === "string" ? record.text.trim() : "";
  if (!text) return null;
  const topicRaw = typeof record.topic === "string" ? record.topic.trim() : "";
  const topic = topicRaw || text.slice(0, 12);
  const assumption =
    typeof record.assumption === "string" && record.assumption.trim()
      ? record.assumption.trim()
      : "不确定就按未知处理";
  return { topic, text: text.slice(0, 24), assumption: assumption.slice(0, 40) };
}

export function normalizeQuestions(raw: unknown, max = 5): Question[] {
  if (!Array.isArray(raw)) return [];
  const out: Question[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const question = normalizeQuestion(item);
    if (!question || seen.has(question.topic)) continue;
    seen.add(question.topic);
    out.push(question);
    if (out.length >= max) break;
  }
  return out;
}

export interface DataFilterContext {
  /** 玩家种族可用名称（单位 / 建筑 / 科技） */
  roster: string[];
  /** 我方至今的订单 */
  myOrders: { name: string; ms: number; kind: string }[];
  /** 已确认完成的建筑名（例如英雄已召唤 ⇒ 祭坛完成） */
  confirmedComplete?: string[];
}

const OPPONENT_PATTERN = /对手|对面|敌方|敌人/;

/** 数据侧过滤：问的东西订单里根本没有、或已确认完成，就别浪费玩家注意力 */
export function questionIsUseful(
  question: Question,
  context: DataFilterContext,
): { ok: boolean; reason?: string } {
  if (OPPONENT_PATTERN.test(question.text)) return { ok: true };
  const mentioned = context.roster.filter((name) => name && question.text.includes(baseName(name)));
  if (mentioned.length === 0) return { ok: true };

  for (const name of mentioned) {
    if (context.confirmedComplete?.some((done) => baseName(name).includes(done) || done.includes(baseName(name)))) {
      return { ok: false, reason: `${name} 已确认完成` };
    }
    const orders = context.myOrders.filter((order) => baseName(order.name) === baseName(name));
    if (orders.length === 0) return { ok: false, reason: `${name} 从未下单，问了也没信息量` };
  }
  return { ok: true };
}

export async function loadAskState(file: string): Promise<AskState> {
  try {
    const raw = JSON.parse(await readFile(file, "utf8")) as Partial<AskState>;
    return {
      askedTopics: raw.askedTopics ?? {},
      askedTexts: Array.isArray(raw.askedTexts) ? raw.askedTexts : [],
      answers: Array.isArray(raw.answers) ? raw.answers : [],
    };
  } catch {
    return createAskState();
  }
}

export async function saveAskState(file: string, state: AskState): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(state, null, 2)}\n`);
}
