import { readFileSync } from "node:fs";
import { createInterface, type Interface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

/**
 * 统一读取玩家输入：
 * - TTY：正常交互式 readline。
 * - 非 TTY（管道 / 脚本）：一次性读完 stdin，再逐行消费，避免 readline 把缓冲里的多行丢掉。
 */
export class LineSource {
  private readonly rl: Interface | null;
  private queue: string[] | null = null;

  constructor() {
    this.rl = input.isTTY ? createInterface({ input, output }) : null;
  }

  get interactive(): boolean {
    return this.rl !== null;
  }

  async ask(prompt: string): Promise<string | null> {
    if (this.rl) {
      try {
        return await this.rl.question(prompt);
      } catch {
        return null;
      }
    }
    if (this.queue === null) {
      let raw = "";
      try {
        raw = readFileSync(0, "utf8");
      } catch {
        raw = "";
      }
      this.queue = raw.split("\n");
    }
    const line = this.queue.shift();
    if (line === undefined) return null;
    output.write(`${prompt}${line}\n`);
    return line;
  }

  close(): void {
    this.rl?.close();
  }
}
