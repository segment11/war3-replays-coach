import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * 复盘知识全部来自 reference/knowledge.md（单一事实来源，便于其他 agent 审阅）。
 * 章节标题带 [prompt] 的注入 system prompt；[review] / [meta] 只给人和审阅 agent 看。
 */
export interface Knowledge {
  file: string;
  /** 注入 system prompt 的部分 */
  prompt: string;
  /** 审阅用部分（证据表、局限、待验证问题） */
  review: string;
  sections: Map<string, string>;
}

const DEFAULT_FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../reference/knowledge.md",
);

const TAG_PATTERN = /^\[(prompt|review|meta)\]\s*/;

export function knowledgeFile(): string {
  return process.env.COACH_KNOWLEDGE_FILE ?? DEFAULT_FILE;
}

export function loadKnowledge(file = knowledgeFile()): Knowledge {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    throw new Error(
      `读不到知识库 ${file}: ${error instanceof Error ? error.message : String(error)}（可用 COACH_KNOWLEDGE_FILE 指定路径）`,
    );
  }

  const sections = new Map<string, string>();
  const promptParts: string[] = [];
  const reviewParts: string[] = [];
  let currentTag = "meta";
  let currentTitle = "（文件头）";
  let buffer: string[] = [];

  const flush = (): void => {
    const body = buffer.join("\n").trim();
    if (!body) return;
    sections.set(currentTitle, body);
    if (currentTag === "prompt") promptParts.push(`## ${currentTitle}\n${body}`);
    else reviewParts.push(`## ${currentTitle}\n${body}`);
  };

  for (const line of raw.split("\n")) {
    if (line.startsWith("## ")) {
      flush();
      const heading = line.slice(3).trim();
      const match = TAG_PATTERN.exec(heading);
      currentTag = match ? match[1] : "prompt";
      currentTitle = heading.replace(TAG_PATTERN, "").trim();
      buffer = [];
      continue;
    }
    buffer.push(line);
  }
  flush();

  return {
    file,
    prompt: promptParts.join("\n\n"),
    review: reviewParts.join("\n\n"),
    sections,
  };
}
