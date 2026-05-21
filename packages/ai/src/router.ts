import { getAnthropicClient, getGroqClient, MODELS, type ModelTier } from "./client.js";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type RouterCallResult = {
  text: string;
  modelUsed: string;
};

type CallOptions = {
  tier?: ModelTier;
  maxTokens?: number;
  temperature?: number;
  responseFormat?: "json_object" | "text";
};

async function callGroq(messages: ChatMessage[], opts: CallOptions): Promise<RouterCallResult> {
  const client = getGroqClient();
  const response = await client.chat.completions.create({
    model: MODELS.groqPrimary,
    messages,
    max_tokens: opts.maxTokens ?? 1024,
    temperature: opts.temperature ?? 0.4,
    response_format: opts.responseFormat === "json_object" ? { type: "json_object" } : undefined,
  });
  const text = response.choices[0]?.message?.content ?? "";
  if (!text) throw new Error("Groq returned empty completion");
  return { text, modelUsed: MODELS.groqPrimary };
}

async function callAnthropic(messages: ChatMessage[], opts: CallOptions): Promise<RouterCallResult> {
  const client = getAnthropicClient();
  const model = opts.tier === "premium" ? MODELS.anthropicPremium : MODELS.anthropicFallback;
  const systemMessages = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const conversation = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  const response = await client.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 1024,
    temperature: opts.temperature ?? 0.4,
    system: systemMessages || undefined,
    messages: conversation,
  });
  const block = response.content[0];
  const text = block && block.type === "text" ? block.text : "";
  if (!text) throw new Error("Anthropic returned empty completion");
  return { text, modelUsed: model };
}

function isRateLimitError(err: unknown): boolean {
  if (!err) return false;
  const status = (err as { status?: number }).status;
  if (status === 429 || status === 503) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes("rate") || msg.includes("quota") || msg.includes("429") || msg.includes("limit");
}

/**
 * Run an inference: Anthropic primary for all users (per founder decision).
 * Groq is kept as the fallback when Anthropic rate-limits or errors.
 * Premium tier uses Claude Opus 4.7; default tier uses Haiku 4.5.
 */
export async function callModel(messages: ChatMessage[], opts: CallOptions = {}): Promise<RouterCallResult> {
  try {
    return await callAnthropic(messages, opts);
  } catch (err) {
    if (!isRateLimitError(err) && opts.tier !== "premium") {
      console.warn("[ai-router] Anthropic failed (non-rate-limit), falling back to Groq:", err instanceof Error ? err.message : err);
    } else if (isRateLimitError(err)) {
      console.warn("[ai-router] Anthropic rate-limited, falling back to Groq.");
    }
    if (opts.tier === "premium") throw err;
    return await callGroq(messages, opts);
  }
}
