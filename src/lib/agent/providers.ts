// Economic Agent — provider-independent model layer.
//
// Rules (from the master blueprint):
//  - LUCIAN is never coupled to one AI company. Providers are adapters that
//    translate to a common message format.
//  - OpenRouter is the first gateway (one key, many models) but is itself
//    just another adapter.
//  - The Agent's identity/memory/tools never depend on which model answers.
//
// All calls run SERVER-SIDE only (API routes) — keys never reach the browser.

export type AgentRole = "system" | "user" | "assistant" | "tool";

export interface AgentMessage {
  role: AgentRole;
  content: string;
}

export interface ChatOptions {
  model: string;
  messages: AgentMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface ProviderAdapter {
  id: string;
  label: string;
  /** Stream a chat completion. Returns a ReadableStream of text chunks. */
  streamChat(apiKey: string, opts: ChatOptions): Promise<ReadableStream<Uint8Array>>;
}

/** Task categories for smart routing (blueprint section 15). */
export type TaskCategory =
  | "GENERAL_CHAT"
  | "DEEP_REASONING"
  | "BUSINESS_RESEARCH"
  | "CODING"
  | "WEB_RESEARCH"
  | "FAST_CLASSIFICATION"
  | "TRADING_ANALYSIS"
  | "INVESTMENT_ANALYSIS";

/** Default model choices per category (OpenRouter model IDs). The user can
 *  override via fixed-model mode or per-chat selection. */
export const SMART_ROUTING_DEFAULTS: Record<TaskCategory, string> = {
  GENERAL_CHAT: "deepseek/deepseek-chat",
  DEEP_REASONING: "deepseek/deepseek-r1",
  BUSINESS_RESEARCH: "deepseek/deepseek-chat",
  CODING: "deepseek/deepseek-chat",
  WEB_RESEARCH: "deepseek/deepseek-chat",
  FAST_CLASSIFICATION: "deepseek/deepseek-chat",
  TRADING_ANALYSIS: "deepseek/deepseek-r1",
  INVESTMENT_ANALYSIS: "deepseek/deepseek-r1",
};

/** Models offered in the picker (extensible; OpenRouter IDs). */
export const AVAILABLE_MODELS: { id: string; label: string }[] = [
  { id: "auto", label: "Auto (Smart Routing)" },
  { id: "deepseek/deepseek-chat", label: "DeepSeek V3" },
  { id: "deepseek/deepseek-r1", label: "DeepSeek R1 (reasoning)" },
  { id: "openai/gpt-4o", label: "GPT-4o" },
  { id: "openai/gpt-4o-mini", label: "GPT-4o mini" },
  { id: "anthropic/claude-sonnet-4", label: "Claude Sonnet 4" },
  { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro" },
];

// ---- OpenAI-compatible SSE streaming (OpenRouter / DeepSeek / OpenAI) -------

async function openAICompatibleStream(
  baseUrl: string,
  apiKey: string,
  opts: ChatOptions,
  extraHeaders: Record<string, string> = {},
): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 4096,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    let detail = `${res.status}`;
    try {
      const data = await res.json();
      detail = data?.error?.message ?? detail;
    } catch { /* non-JSON */ }
    throw new Error(`Model provider error: ${detail}`);
  }

  // Transform the SSE stream into plain text chunks.
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const reader = res.body.getReader();

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          const delta = json.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta.length > 0) {
            controller.enqueue(encoder.encode(delta));
          }
        } catch { /* partial JSON across chunks — buffered above */ }
      }
    },
    cancel() {
      reader.cancel();
    },
  });
}

export const OpenRouterProvider: ProviderAdapter = {
  id: "openrouter",
  label: "OpenRouter",
  streamChat(apiKey, opts) {
    return openAICompatibleStream("https://openrouter.ai/api/v1", apiKey, opts, {
      "HTTP-Referer": "https://lucian-workspace.local",
      "X-Title": "LUCIAN WORKSPACE",
    });
  },
};

export const DeepSeekProvider: ProviderAdapter = {
  id: "deepseek",
  label: "DeepSeek (direct)",
  streamChat(apiKey, opts) {
    // DeepSeek's native API uses different model IDs (strip the prefix).
    const model = opts.model
      .replace(/^deepseek\//, "")
      .replace("deepseek-r1", "deepseek-reasoner");
    return openAICompatibleStream("https://api.deepseek.com/v1", apiKey, { ...opts, model });
  },
};

export const OpenAIProvider: ProviderAdapter = {
  id: "openai",
  label: "OpenAI (direct)",
  streamChat(apiKey, opts) {
    const model = opts.model.replace(/^openai\//, "");
    return openAICompatibleStream("https://api.openai.com/v1", apiKey, { ...opts, model });
  },
};

export const PROVIDERS: ProviderAdapter[] = [OpenRouterProvider, DeepSeekProvider, OpenAIProvider];

/** Pick the provider + key to use. OpenRouter first (covers all models). */
export function resolveProvider(keys: {
  openrouterKey?: string | null;
  deepseekKey?: string | null;
  openaiKey?: string | null;
}): { provider: ProviderAdapter; apiKey: string } | null {
  if (keys.openrouterKey) return { provider: OpenRouterProvider, apiKey: keys.openrouterKey };
  if (keys.deepseekKey) return { provider: DeepSeekProvider, apiKey: keys.deepseekKey };
  if (keys.openaiKey) return { provider: OpenAIProvider, apiKey: keys.openaiKey };
  return null;
}

/** Very light task classification for smart routing. */
export function classifyTask(text: string): TaskCategory {
  const t = text.toLowerCase();
  if (/\b(code|component|function|bug|error|typescript|react|api route|refactor)\b/.test(t)) return "CODING";
  if (/\b(trade|trading|chart|candle|stop.?loss|btc|position|leverage)\b/.test(t)) return "TRADING_ANALYSIS";
  if (/\b(invest|portfolio|stock|dividend|thesis|holding)\b/.test(t)) return "INVESTMENT_ANALYSIS";
  if (/\b(business|market|niche|saas|revenue|competitor|opportunit)\b/.test(t)) return "BUSINESS_RESEARCH";
  if (/\b(why|explain|analyze|reason|compare|strategy|plan)\b/.test(t) && t.length > 200) return "DEEP_REASONING";
  return "GENERAL_CHAT";
}
