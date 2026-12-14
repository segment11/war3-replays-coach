export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMConfig {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

const PRESETS: Record<string, { baseUrl: string; keyEnv: string; model: string }> = {
  dashscope: {
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    keyEnv: "DASHSCOPE_API_KEY",
    model: "qwen-plus",
  },
  minimax: {
    baseUrl: "https://api.minimaxi.com/v1",
    keyEnv: "MINIMAX_API_KEY",
    model: "MiniMax-M1",
  },
};

export function llmConfigFromEnv(): LLMConfig {
  const provider = (process.env.LLM_PROVIDER ?? "dashscope").toLowerCase();
  const preset = PRESETS[provider] ?? PRESETS.dashscope;
  const apiKey = process.env.LLM_API_KEY ?? process.env[preset.keyEnv] ?? "";
  if (!apiKey) {
    throw new Error(
      `缺少 API key: 设置 ${preset.keyEnv}（或 LLM_API_KEY），或用 LLM_PROVIDER=minimax 切换供应商`,
    );
  }
  return {
    provider,
    baseUrl: (process.env.LLM_BASE_URL ?? preset.baseUrl).replace(/\/+$/, ""),
    apiKey,
    model: process.env.LLM_MODEL ?? preset.model,
  };
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  retries?: number;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  const config = llmConfigFromEnv();
  const { temperature = 0.4, maxTokens = 900, timeoutMs = 90_000, retries = 2 } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model: config.model, messages, temperature, max_tokens: maxTokens }),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        const error = new Error(`LLM ${config.provider}/${config.model} HTTP ${response.status}: ${text.slice(0, 400)}`);
        if (retryable && attempt < retries) {
          lastError = error;
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw error;
      }
      const json = JSON.parse(text) as {
        choices?: { message?: { content?: string } }[];
        base_resp?: { status_code?: number; status_msg?: string };
      };
      if (json.base_resp && json.base_resp.status_code && json.base_resp.status_code !== 0) {
        throw new Error(
          `LLM ${config.provider} 返回错误 ${json.base_resp.status_code}: ${json.base_resp.status_msg}`,
        );
      }
      const content = json.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error(`LLM 返回空内容: ${text.slice(0, 200)}`);
      return content;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const retryable = message.includes("HTTP 429") || message.includes("HTTP 5") || message.includes("aborted");
      if (!retryable || attempt >= retries) throw error;
      await sleep(1500 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
