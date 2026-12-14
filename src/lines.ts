import { createInterface, type Interface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

/**
 * 统一读取玩家输入：
 * - TTY：正常交互式 readline。
 * - 非 TTY（管道 / 脚本）：一次性读完 stdin，再逐行消费，避免 readline 把缓冲里的多行丢掉。
 *   用 process.stdin 的异步迭代而不是 readFileSync(0)：后者在部分 Windows shell 上会抛 EBADF / EINVAL。
 */
export class LineSource {
  private readonly rl: Interface | null;
  private queue: string[] | null = null;
  private loading: Promise<string[]> | null = null;

  constructor() {
    this.rl = input.isTTY ? createInterface({ input, output }) : null;
  }

  get interactive(): boolean {
    return this.rl !== null;
  }

  private async readAllStdin(): Promise<string[]> {
    const chunks: Buffer[] = [];
    try {
      for await (const chunk of input) chunks.push(Buffer.from(chunk));
    } catch {
      return [];
    }
    return Buffer.concat(chunks).toString("utf8").split("\n");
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
      this.loading ??= this.readAllStdin();
      this.queue = await this.loading;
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
