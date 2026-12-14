import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  ASK_LIMITS,
  acceptQuestion,
  createAskState,
  hasAnswered,
  loadAskState,
  normalizeQuestion,
  normalizeQuestions,
  questionIsUseful,
  recordAnswer,
  recordQuestion,
  saveAskState,
  topicBudgetLeft,
  unansweredTopics,
} from "../src/ask.js";

test("同一话题最多问 2 次，已回答不再问", () => {
  const state = createAskState();
  const question = { topic: "order-done", text: "猎手大厅造完了吗？", assumption: "按没造完算" };
  assert.equal(topicBudgetLeft(state, "order-done"), ASK_LIMITS.maxPerTopic);
  assert.equal(acceptQuestion(state, question).ok, true);

  recordQuestion(state, question);
  recordQuestion(state, question);
  assert.equal(topicBudgetLeft(state, "order-done"), 0);
  assert.equal(acceptQuestion(state, question).ok, false);

  const other = { topic: "intent", text: "3:40 是想开矿还是被逼的？", assumption: "按被逼算" };
  recordQuestion(state, other);
  // 同一句话换个 topic 也不许再问
  assert.equal(acceptQuestion(state, { ...other, topic: "intent-2" }).ok, false);
  assert.deepEqual(unansweredTopics(state).sort(), ["intent", "order-done"]);
  recordAnswer(state, { topic: "intent", question: other.text, answer: "想开矿" });
  assert.equal(hasAnswered(state, "intent"), true);
  assert.equal(acceptQuestion(state, other).ok, false);
  assert.deepEqual(unansweredTopics(state), ["order-done"]);
});

test("问题归一化：默认值、截断、去重、上限", () => {
  assert.equal(normalizeQuestion(null), null);
  assert.equal(normalizeQuestion({ text: "   " }), null);

  const minimal = normalizeQuestion({ text: "  卡人口吗？  " });
  assert.deepEqual(minimal, { topic: "卡人口吗？", text: "卡人口吗？", assumption: "不确定就按未知处理" });

  const full = normalizeQuestion({ topic: "supply", text: "卡人口吗？", assumption: "按没卡算" });
  assert.deepEqual(full, { topic: "supply", text: "卡人口吗？", assumption: "按没卡算" });

  const many = normalizeQuestions(
    [
      { topic: "a", text: "问题A" },
      { topic: "a", text: "重复A" },
      { topic: "b", text: "问题B" },
      { topic: "c", text: "问题C" },
    ],
    2,
  );
  assert.deepEqual(many.map((q) => q.topic), ["a", "b"]);
  assert.deepEqual(normalizeQuestions("not-an-array"), []);
});

test("回答落盘与读回", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "war3-coach-ask-"));
  try {
    const file = path.join(dir, "nested", "answers.json");
    assert.deepEqual(await loadAskState(file), createAskState());

    const state = createAskState();
    recordQuestion(state, { topic: "supply", text: "卡人口吗？", assumption: "按没卡算" });
    recordAnswer(state, { topic: "supply", question: "卡人口吗？", answer: "卡了" });
    await saveAskState(file, state);

    const loaded = await loadAskState(file);
    assert.equal(loaded.askedTopics.supply, 1);
    assert.equal(loaded.answers.length, 1);
    assert.equal(loaded.answers[0].answer, "卡了");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("数据侧过滤：没下单的、已确认完成的不问", () => {
  const base = {
    roster: ["猎手大厅", "战争之树[二本]", "长者祭坛", "树妖"],
    myOrders: [
      { name: "长者祭坛", ms: 4_000, kind: "building" },
      { name: "树妖", ms: 300_000, kind: "unit" },
    ],
    confirmedComplete: ["祭坛"],
  };
  const q = (text: string) => ({ topic: text, text, assumption: "默认" });

  assert.equal(questionIsUseful(q("看到对手二本了吗？"), base).ok, true, "对手相关直接放行");
  assert.equal(questionIsUseful(q("那段时间卡人口吗？"), base).ok, true, "经济/人口类无实体，放行");
  assert.equal(questionIsUseful(q("长者祭坛造完了吗？"), base).ok, false, "英雄已召唤 ⇒ 祭坛完成");
  assert.equal(questionIsUseful(q("猎手大厅造完了吗？"), base).ok, false, "从未下单");
  assert.equal(questionIsUseful(q("战争之树升了吗？"), base).ok, false, "带等级标注的名字也要能匹配");
  assert.equal(
    questionIsUseful(q("树妖出了吗？"), base).ok,
    true,
    "有订单的实体可以问",
  );
});
