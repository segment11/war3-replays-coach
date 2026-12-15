import assert from "node:assert/strict";
import { test } from "node:test";
import { loadKnowledge, knowledgeFile } from "../src/knowledge.js";

test("知识库单一文件可加载，prompt / review 段分离", () => {
  const knowledge = loadKnowledge();
  assert.match(knowledge.file, /reference\/knowledge\.md$/);
  assert.ok(knowledge.prompt.length > 500, "prompt 段不应为空");
  assert.ok(knowledge.review.length > 500, "review 段不应为空");

  const required = [
    "复盘分析师角色与输出纪律",
    "数据边界",
    "因果推断纪律",
    "科技等级判定",
    "通用 1v1 基准",
    "侦察窗口复盘",
    "复盘追问规则",
    "物品节奏与购买建议",
    "门槛与口径备注",
    "暗夜门槛速查",
    "暗夜可复用规则",
    "对手种族专项",
  ];
  for (const title of required) {
    assert.ok(knowledge.sections.has(title), `缺少章节: ${title}`);
    assert.ok(knowledge.prompt.includes(title), `${title} 应该在 prompt 段`);
  }

  // 实时教练相关的章节不应该再存在
  assert.ok(!knowledge.sections.has("实时提醒规则"));
  assert.ok(!knowledge.sections.has("主动提问规则"));
  assert.ok(!knowledge.sections.has("侦察与对手路线判断"));
  assert.match(knowledge.prompt, /已经打完/);

  // 证据表 / 待验证问题整段不应进 prompt（正文里提到名字是允许的）
  assert.ok(!knowledge.prompt.includes("## 证据表"));
  assert.ok(!knowledge.prompt.includes("## 待验证问题"));
  assert.ok(knowledge.review.includes("## 证据表"));
  assert.ok(knowledge.review.includes("## 待验证问题"));
});

test("门槛定义表在 review 段（含 G1-G10 与证据强度），prompt 段只留速查", () => {
  const knowledge = loadKnowledge();
  const gates = knowledge.sections.get("暗夜 1v1 门槛清单（定义与证据）") ?? "";
  assert.ok(gates.length > 0, "门槛定义表应存在");
  assert.ok(!knowledge.prompt.includes("| G1 |"), "门槛定义表不应进 prompt");
  assert.match(knowledge.prompt, /G1 祭坛 \/ 英雄召唤 timing（\*\*观察项\*\*/);
  assert.match(knowledge.prompt, /G10 月亮井数量（\*\*观察项\*\*/);
  for (let i = 1; i <= 10; i += 1) {
    assert.match(gates, new RegExp(`\\| G${i} \\|`), `缺少门槛 G${i}`);
  }
  assert.match(gates, /✅/);
  assert.match(gates, /⚠️/);
  assert.match(gates, /观察项/, "G1 / G10 已降为观察项，定义表里要能看到");
});

test("知识库路径可用环境变量覆盖，缺失时报错清晰", () => {
  const original = process.env.COACH_KNOWLEDGE_FILE;
  try {
    process.env.COACH_KNOWLEDGE_FILE = "/tmp/definitely-missing-knowledge.md";
    assert.equal(knowledgeFile(), "/tmp/definitely-missing-knowledge.md");
    assert.throws(() => loadKnowledge(), /读不到知识库/);
  } finally {
    if (original === undefined) delete process.env.COACH_KNOWLEDGE_FILE;
    else process.env.COACH_KNOWLEDGE_FILE = original;
  }
});
