import { mkdir, writeFile } from "node:fs/promises";
import { readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import path from "node:path";
import { stdin as input } from "node:process";
import {
  acceptQuestion,
  loadAskState,
  recordAnswer,
  recordQuestion,
  saveAskState,
  type AskState,
  type Question,
} from "./ask.js";
import { ask, contextFor, review, reviewQuestions } from "./coach.js";
import {
  computeStats,
  defaultDbPath,
  endSession,
  logAnswer,
  logGateResults,
  logQuestion,
  logTurn,
  openDb,
  resetDb,
  startSession,
  upsertReplay,
  type Db,
} from "./db.js";
import { fmtTime, raceName } from "./ids.js";
import { buildDump, renderDump } from "./dump.js";
import { renderItemReference, renderItemReferenceCompact } from "./items.js";
import { LineSource } from "./lines.js";
import { findPlayer, hasUnreliableData, loadReplay, opponentsOf } from "./replay.js";
import { findSample } from "./samples.js";
import { evaluateGates } from "./gates.js";
import { renderFullTimeline } from "./state.js";
import type { PlayerInfo, Replay } from "./types.js";

interface Args {
  command: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

const HELP = `war3-coach — Warcraft III 1v1 录像复盘分析

只做录像分析，不做实时对局教练。

用法:
  npm run coach -- dump   <replay.w3g> [--me <名字>] [--players] [--hide-opponent] [--json]
  npm run coach -- review <replay.w3g> [--me <名字>] [--hide-opponent] [--show-data] [--ask|--no-ask]
  npm run coach -- batch  <replay.w3g|目录>... [--race N] [--out analysis] [--hide-opponent] [--ask|--no-ask]
  npm run coach -- ask    <replay.w3g> [--me <名字>] [--hide-opponent]
  npm run coach -- items  <replay.w3g|目录>... [--race N] [--out analysis/items-reference.md]
  npm run coach -- stats  [--race N] [--last 20]
  npm run coach -- db     [--reset]

说明:
  dump    **无 LLM**：输出门槛判定、关键 timing、侦察窗口真值、物品时间线、完整订单时间线；
          给 AI agent 读，由 agent 自己写复盘报告（推荐路径）
  review  单局复盘（内置 LLM，fallback）：门槛自检 + 最该改的 3 条 + 侦察窗口与对手路线 + 物品节奏 + 可复用知识；
          随后追问最多 5 个能改变结论的问题（--no-ask 跳过）
  batch   批量复盘：自动挑出指定种族（默认暗夜 N）的玩家作为「我方」，逐局生成报告到 --out 目录
  ask     录像问答：针对这一局录像提问，答案只依据录像数据
  items   从一批录像生成物品节奏参考表（按胜/负 × 阶段），可写进知识库
  stats   本地数据库里的历史画像（门槛违反率、对阵胜率、timing 中位数、未回答的问题）
  db      查看 / 清空本地数据库（--reset）

持久化:
  默认写入 data/coach.db（SQLite，可用 --db <path> 或 COACH_DB 覆盖）。
  存: 录像元数据与关键 timing、会话、复盘追问与回答、门槛自检结果、问答轮次。
  历史画像会自动注入 system prompt，让复盘指出反复出现的问题。

环境变量:
  LLM_PROVIDER=dashscope|minimax   LLM_MODEL=...   LLM_API_KEY=...
  COACH_KNOWLEDGE_FILE=...         换一份知识库
  --hide-opponent 迷雾视角：复盘时不使用对手数据`;

function parseArgs(argv: string[]): Args {
  const [command = "help", ...rest] = argv;
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith("--")) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }
  return { command, positional, flags };
}

const num = (value: string | boolean | undefined, fallback: number): number => {
  const parsed = typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
};

const wantsAnswers = (flags: Args["flags"]): boolean =>
  flags["no-ask"] !== true && (flags.ask === true || input.isTTY === true);

function describePlayers(replay: Replay): string {
  return replay.players
    .map((p, i) => `  [${i + 1}] ${p.name}  ${raceName(p.race)}  team=${p.team}  APM=${p.apm}`)
    .join("\n");
}

function makeSlug(file: string, replay: Replay, me: PlayerInfo): string {
  const base = basename(file).replace(/\.w3g$/i, "");
  const result = replay.meta.winningTeam === me.team ? "胜" : "负";
  return `${base.replace(/[^\w一-龥.-]+/g, "_")}_${replay.meta.matchup}_${result}`;
}

async function resolveMe(replay: Replay, flags: Args["flags"], lines: LineSource): Promise<PlayerInfo> {
  const needle = typeof flags.me === "string" ? flags.me : undefined;
  if (needle) {
    const found = findPlayer(replay, needle);
    if (!found) throw new Error(`找不到玩家 "${needle}"。可选:\n${describePlayers(replay)}`);
    return found;
  }
  if (replay.players.length === 1) return replay.players[0];
  const answer = await lines.ask(`你是哪位玩家？输入序号（默认 1）\n${describePlayers(replay)}\n> `);
  const index = Number((answer ?? "").trim() || "1") - 1;
  const player = replay.players[index];
  if (!player) throw new Error("序号无效");
  return player;
}

/** 逐条问，玩家直接回车表示跳过（沿用默认假设） */
async function collectAnswers(questions: Question[], lines: LineSource, state: AskState): Promise<number> {
  let answered = 0;
  for (const question of questions) {
    const raw = await lines.ask(`  ${question.text}（默认: ${question.assumption}）\n  > `);
    if (raw === null) break;
    const answer = raw.trim();
    if (!answer) continue;
    recordAnswer(state, { topic: question.topic, question: question.text, answer });
    answered += 1;
  }
  return answered;
}

const questionsSection = (questions: Question[], state: AskState): string => {
  if (questions.length === 0) return "";
  const lines = ["## 复盘追问", ""];
  questions.forEach((question, index) => {
    const answer = state.answers.find((a) => a.topic === question.topic);
    lines.push(
      `${index + 1}. ${question.text}（默认假设: ${question.assumption}）`,
      answer ? `   - 玩家回答: ${answer.answer}` : "   - 玩家回答: （未回答，按默认假设）",
    );
  });
  lines.push("");
  return lines.join("\n");
};

function printStats(db: Db, race: string | undefined, last: number): void {
  const stats = computeStats(db, { race, last });
  if (stats.replays === 0) {
    console.log("数据库里还没有录像记录。先跑 review / batch。");
    return;
  }
  console.log(stats.profile);
  console.log("\n门槛明细:");
  const gates = Object.entries(stats.gateViolations).sort((a, b) => a[0].localeCompare(b[0]));
  if (gates.length === 0) console.log("  （还没有门槛自检结果，需要跑过 review / batch）");
  for (const [gate, v] of gates) {
    console.log(`  ${gate}: 通过 ${v.evaluated - v.failed - v.warned}/${v.evaluated}，❌${v.failed} ⚠️${v.warned}`);
  }
  const pending = Object.entries(stats.unanswered);
  if (pending.length) console.log(`\n未回答的追问: ${pending.map(([t, n]) => `${t}×${n}`).join("、")}`);
}

const listFiles = (positional: string[]): string[] =>
  positional.flatMap((entry) => {
    const stat = statSync(entry);
    if (!stat.isDirectory()) return [entry];
    return readdirSync(entry)
      .filter((name) => name.toLowerCase().endsWith(".w3g"))
      .map((name) => join(entry, name));
  });

async function main(): Promise<void> {
  const { command, positional, flags } = parseArgs(process.argv.slice(2));

  if (command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return;
  }

  if (typeof flags.provider === "string") process.env.LLM_PROVIDER = flags.provider;
  if (typeof flags.model === "string") process.env.LLM_MODEL = flags.model;
  const dbPath = typeof flags.db === "string" ? flags.db : defaultDbPath();
  const db = await openDb(dbPath);
  const lines = new LineSource();
  const outDir = typeof flags.out === "string" ? flags.out : "analysis";
  const hideOpponent = flags["hide-opponent"] === true;

  try {
    if (command === "db") {
      if (flags.reset === true) {
        resetDb(db);
        console.log(`已清空 ${dbPath}`);
        return;
      }
      const count = (table: string): number =>
        Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
      console.log(`数据库: ${dbPath}`);
      for (const table of ["replays", "sessions", "questions", "gate_results", "turns"]) {
        console.log(`  ${table}: ${count(table)}`);
      }
      return;
    }

    if (command === "stats") {
      const race = typeof flags.race === "string" ? flags.race.toUpperCase() : undefined;
      printStats(db, race, num(flags.last, 20));
      return;
    }

    if (command === "items") {
      const race = typeof flags.race === "string" ? flags.race.toUpperCase() : "N";
      const files = listFiles(positional);
      const wins: { replay: Replay; me: PlayerInfo }[] = [];
      const losses: { replay: Replay; me: PlayerInfo }[] = [];
      const seen = new Set<string>();
      for (const file of files) {
        let target: Replay;
        try {
          target = await loadReplay(file);
        } catch (error) {
          console.error(`跳过 ${file}: ${error instanceof Error ? error.message : String(error)}`);
          continue;
        }
        // 同一局多个文件只算一次
        if (seen.has(target.meta.fingerprint)) {
          console.error(`跳过 ${file}: 与已统计的录像是同一局（内容指纹相同）`);
          continue;
        }
        if (hasUnreliableData(target)) {
          console.error(`跳过 ${file}: 解析不完整（告警 ${target.meta.parseWarnings} 条）`);
          continue;
        }
        seen.add(target.meta.fingerprint);
        const candidates = target.players.filter((p) => p.race === race);
        if (candidates.length !== 1) continue;
        const me = candidates[0];
        (target.meta.winningTeam === me.team ? wins : losses).push({ replay: target, me });
      }
      const groups = [
        { label: `${race} 胜局`, entries: wins },
        { label: `${race} 负局`, entries: losses },
      ];
      const body = [
        "# 物品节奏参考",
        "",
        `来源: ${files.length} 个录像文件，种族 ${race}；订单无法区分「购买」与「使用」，时间为下单时间。`,
        "限制: 录像里没有金钱、物品栏、掉落表；交接 / 地面物品事件不带物品 ID。",
        "",
        "## 紧凑版（可粘贴进知识库 [prompt] 段）",
        "",
        renderItemReferenceCompact(groups),
        "",
        "## 明细（按阶段）",
        "",
        renderItemReference(groups),
      ].join("\n");
      const outFile = typeof flags.out === "string" ? flags.out : join(outDir, "items-reference.md");
      await mkdir(path.dirname(outFile), { recursive: true });
      await writeFile(outFile, body);
      console.log(body);
      console.log(`\n已写入 ${outFile}`);
      return;
    }

    const needsReplay = command === "review" || command === "ask" || command === "dump";
    const file = positional[0];
    if (needsReplay && !file) throw new Error(`缺少录像文件参数\n\n${HELP}`);

    const replay = needsReplay && file ? await loadReplay(file) : undefined;
    if (replay && flags.players === true) {
      console.log(`录像: ${replay.meta.map} | 时长 ${fmtTime(replay.meta.durationMs)} | 对阵 ${replay.meta.matchup}`);
      console.log(describePlayers(replay));
      console.log("\n用 --me <名字片段> 指定我方。");
      return;
    }
    const me = replay ? await resolveMe(replay, flags, lines) : undefined;
    const profileRace = me?.race ?? (typeof flags.race === "string" ? flags.race.toUpperCase() : undefined);
    const profile = computeStats(db, { race: profileRace, last: num(flags.last, 20) }).profile;

    if (replay && me) {
      const opponents = opponentsOf(replay, me);
      console.log(
        `录像: ${replay.meta.map} | 版本 ${replay.meta.version} | 时长 ${fmtTime(replay.meta.durationMs)}`,
      );
      console.log(
        `我方: ${me.name}（${raceName(me.race)}） vs ${opponents.map((p) => `${p.name}（${raceName(p.race)}）`).join(", ") || "无"}`,
      );
      if (hideOpponent) console.log("迷雾视角: 复盘不使用对手数据");
      if (hasUnreliableData(replay)) {
        console.log(
          `⚠️ 数据不完整: w3gjs 解析告警 ${replay.meta.parseWarnings} 条（命令块 ${replay.meta.commandBlocks}），订单可能缺失，门槛判定不可靠；本局不计入历史画像。`,
        );
      }
      if (profile) console.log("已注入历史画像（可用 stats 查看明细）");
    }

    if (command === "dump") {
      if (!replay || !me || !file) throw new Error("dump 需要录像文件");
      const dump = buildDump(replay, me, hideOpponent);
      const askState = await loadAskState(join(outDir, `${makeSlug(file, replay, me)}.review-answers.json`));
      const sample = findSample(file);
      if (flags.json === true) {
        console.log(JSON.stringify({ ...dump, profile, askState, sample: sample ?? null }, null, 2));
      } else {
        console.log(renderDump(dump, profile, askState, sample));
      }
      return;
    }

    if (command === "review") {
      if (!replay || !me || !file) throw new Error("review 需要录像文件");
      if (flags["show-data"]) console.log(`\n${renderFullTimeline(replay, me, hideOpponent)}\n`);
      if (flags["dry-run"]) return;

      const replayId = upsertReplay(db, file, replay, me);
      const sessionId = startSession(db, { mode: "review", replayId });
      const answersPath = join(outDir, `${makeSlug(file, replay, me)}.review-answers.json`);
      const state = await loadAskState(answersPath);

      console.log("\n正在生成复盘...\n");
      let report = await review(replay, me, hideOpponent, state.answers, profile);
      console.log(report);
      logGateResults(db, replayId, evaluateGates(replay, me, hideOpponent));

      if (flags["no-ask"] !== true) {
        const questions = await reviewQuestions(replay, me, report, state, profile);
        if (questions.length) {
          for (const question of questions) {
            if (!acceptQuestion(state, question).ok) continue;
            recordQuestion(state, question);
            logQuestion(db, sessionId, question);
          }
          console.log("\n想确认几件事（回车跳过，按默认假设继续）:");
          for (const question of questions) console.log(`  - ${question.text}（默认: ${question.assumption}）`);
          if (wantsAnswers(flags)) {
            const before = state.answers.length;
            const answered = await collectAnswers(questions, lines, state);
            for (const answer of state.answers.slice(before)) logAnswer(db, sessionId, answer.topic, answer.answer);
            if (answered > 0) {
              console.log(`\n收到 ${answered} 条补充信息，重新生成复盘...\n`);
              report = await review(replay, me, hideOpponent, state.answers, profile);
              console.log(report);
              logGateResults(db, replayId, evaluateGates(replay, me, hideOpponent));
            }
          }
          await saveAskState(answersPath, state);
          console.log(`\n回答已记录到 ${answersPath}（下次复盘自动带上）`);
        }
      }
      endSession(db, sessionId);
      return;
    }

    if (command === "batch") {
      const race = typeof flags.race === "string" ? flags.race.toUpperCase() : "N";
      const files = listFiles(positional);
      await mkdir(outDir, { recursive: true });
      const summary: string[] = [];
      const interactive = wantsAnswers(flags);

      for (const file of files) {
        let target: Replay;
        try {
          target = await loadReplay(file);
        } catch (error) {
          console.error(`跳过 ${file}: ${error instanceof Error ? error.message : String(error)}`);
          continue;
        }
        const candidates = target.players.filter((p) => p.race === race);
        if (candidates.length !== 1) {
          console.error(`跳过 ${file}: 种族 ${race} 的玩家数量为 ${candidates.length}`);
          continue;
        }
        const me = candidates[0];
        const opponents = opponentsOf(target, me);
        const result = target.meta.winningTeam === me.team ? `${race}胜` : `${race}负`;
        const slug = makeSlug(file, target, me);
        const answersPath = join(outDir, `${slug}.review-answers.json`);
        const state = await loadAskState(answersPath);
        const replayId = upsertReplay(db, file, target, me);
        const sessionId = startSession(db, { mode: "batch", replayId });
        const batchProfile = computeStats(db, { race, last: num(flags.last, 20) }).profile;

        let report =
          flags["dry-run"] === true
            ? "（dry-run，未调用 LLM）"
            : await review(target, me, hideOpponent, state.answers, batchProfile);
        if (flags["dry-run"] !== true) logGateResults(db, replayId, evaluateGates(target, me, hideOpponent));

        let questions: Question[] = [];
        if (flags["dry-run"] !== true && flags["no-ask"] !== true) {
          questions = await reviewQuestions(target, me, report, state, batchProfile);
          for (const question of questions) {
            if (!acceptQuestion(state, question).ok) continue;
            recordQuestion(state, question);
            logQuestion(db, sessionId, question);
          }
          if (interactive && questions.length) {
            console.log(`\n[${basename(file)}] 复盘追问:`);
            const before = state.answers.length;
            const answered = await collectAnswers(questions, lines, state);
            for (const answer of state.answers.slice(before)) logAnswer(db, sessionId, answer.topic, answer.answer);
            if (answered > 0) {
              report = await review(target, me, hideOpponent, state.answers, batchProfile);
              logGateResults(db, replayId, evaluateGates(target, me, hideOpponent));
            }
          }
        }
        if (questions.length) await saveAskState(answersPath, state);
        endSession(db, sessionId);

        const body = [
          `# ${basename(file).replace(/\.w3g$/i, "")} — ${target.meta.matchup} — ${result}`,
          "",
          `- 录像: \`${file}\``,
          `- 地图: ${target.meta.map} | 版本: ${target.meta.version} | 时长: ${fmtTime(target.meta.durationMs)}`,
          `- 我方(${raceName(me.race)}): ${me.name} APM ${me.apm}`,
          `- 对手: ${opponents.map((p) => `${p.name}(${raceName(p.race)}) APM ${p.apm}`).join(", ") || "无"}`,
          `- 结果: ${result}`,
          "",
          "## 复盘",
          "",
          report,
          "",
          questionsSection(questions, state),
          "## 原始数据",
          "",
          "```",
          renderFullTimeline(target, me, hideOpponent),
          "```",
          "",
        ].join("\n");
        const outFile = join(outDir, `${slug}.md`);
        await writeFile(outFile, body);
        summary.push(
          `${result}  ${fmtTime(target.meta.durationMs)}  ${target.meta.matchup}  ${basename(file)}  ->  ${outFile}${questions.length ? `  (追问 ${questions.length})` : ""}`,
        );
        console.log(`✔ ${summary[summary.length - 1]}`);
      }

      console.log(`\n共 ${summary.length} 局:`);
      summary.sort().forEach((line) => console.log(`  ${line}`));
      console.log(`\n数据已写入 ${dbPath}；用 \`npm run coach -- stats\` 看历史画像。`);
      return;
    }

    if (command === "ask") {
      if (!replay || !me || !file) throw new Error("ask 需要录像文件（本工具只做录像分析）");
      const data = renderFullTimeline(replay, me, hideOpponent);
      const coachContext = contextFor(replay, me, hideOpponent);
      const answersPath = join(outDir, `${makeSlug(file, replay, me)}.review-answers.json`);
      const state = await loadAskState(answersPath);
      const replayId = upsertReplay(db, file, replay, me);
      const sessionId = startSession(db, { mode: "ask", replayId });
      const dialogue = { history: [] };

      console.log("录像问答已就绪。输入问题，回车发送；输入 exit 退出。");
      console.log("回答只依据这局录像数据；分析可能追问，想回答就直接说。\n");
      try {
        while (true) {
          const raw = await lines.ask("你> ");
          if (raw === null) break;
          const text = raw.trim();
          if (!text) continue;
          if (text === "exit" || text === "quit") break;
          logTurn(db, sessionId, "user", text);

          try {
            const result = await ask(dialogue, text, data, coachContext, state, profile);
            console.log(`\n分析> ${result.reply}\n`);
            logTurn(db, sessionId, "assistant", result.reply);
            if (result.question) {
              logQuestion(db, sessionId, result.question);
              console.log(`? ${result.question.text}（默认: ${result.question.assumption}）\n`);
            }
          } catch (error) {
            console.error(`[coach] 失败: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      } finally {
        if (Object.keys(state.askedTopics).length) await saveAskState(answersPath, state);
        endSession(db, sessionId);
      }
      return;
    }

    throw new Error(`未知命令: ${command}\n\n${HELP}`);
  } finally {
    lines.close();
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
