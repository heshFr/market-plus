import type Anthropic from "@anthropic-ai/sdk";
import { getAnthropicClient, MODELS } from "@marketpulse/ai";
import type { ReasonerOutput, Direction, Horizon, MacroSnapshot, PrecedentMatch } from "./types";
import { FORBIDDEN_WORDS } from "./types";
import { REASONER_SYSTEM_PROMPT, buildReasonerUserMessage } from "./prompts/reasoner";

const VALID_DIRECTION = new Set<Direction>(["up", "down", "unclear"]);
const VALID_HORIZON = new Set<Horizon>(["intraday", "short", "medium", "long"]);

export interface ReasonerInput {
  eventTitle: string;
  eventSummary: string | null;
  category: string;
  symbol: string;
  assetName: string;
  assetClass: string;
  precedents: PrecedentMatch[];
  macro: MacroSnapshot;
}

export interface ReasonerResult {
  output: ReasonerOutput;
  modelUsed: string;
  latencyMs: number;
  costUsd: number;
  degraded: boolean;
}

function extractJson(raw: string): string {
  const fence = raw.match(/```(?:json)?\s*([\s\S]+?)\s*```/);
  if (fence?.[1]) return fence[1].trim();
  const a = raw.indexOf("{");
  const b = raw.lastIndexOf("}");
  return a >= 0 && b > a ? raw.slice(a, b + 1) : raw.trim();
}

function checkForbidden(text: string): void {
  const low = text.toLowerCase();
  for (const w of FORBIDDEN_WORDS) {
    if (low.includes(w)) throw new Error(`forbidden word: ${w}`);
  }
}

function validate(parsed: unknown): ReasonerOutput {
  if (!parsed || typeof parsed !== "object") throw new Error("reasoner: non-object");
  const p = parsed as Record<string, unknown>;
  const direction = String(p.direction ?? "").toLowerCase() as Direction;
  const horizon = String(p.time_horizon ?? "").toLowerCase() as Horizon;
  if (!VALID_DIRECTION.has(direction)) throw new Error(`reasoner: bad direction ${direction}`);
  if (!VALID_HORIZON.has(horizon)) throw new Error(`reasoner: bad horizon ${horizon}`);
  const raw_confidence = Math.max(0, Math.min(1, Number(p.raw_confidence ?? 0)));
  const eb = String(p.explanation_beginner ?? "").trim();
  const ee = String(p.explanation_expert ?? "").trim();
  if (!eb || !ee) throw new Error("reasoner: missing explanation");
  checkForbidden(eb);
  const causal = Array.isArray(p.causal_chain) ? (p.causal_chain as unknown[]).map(String) : [];
  const second = Array.isArray(p.second_order)
    ? (p.second_order as unknown[]).map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        const dir = String(o.direction ?? "unclear").toLowerCase() as Direction;
        return {
          symbol: String(o.symbol ?? ""),
          direction: VALID_DIRECTION.has(dir) ? dir : "unclear",
          reason: String(o.reason ?? ""),
        };
      }).filter((s) => s.symbol)
    : [];
  return {
    direction: raw_confidence < 0.3 ? "unclear" : direction,
    time_horizon: horizon,
    raw_confidence,
    explanation_beginner: eb,
    explanation_expert: ee,
    invalidation_conditions: String(p.invalidation_conditions ?? "n/a"),
    historical_precedent: String(p.historical_precedent ?? "No strong precedent"),
    causal_chain: causal,
    precedent_support: String(p.precedent_support ?? ""),
    second_order: second,
  };
}

function estimateCost(inputTokens: number, outputTokens: number): number {
  return (inputTokens * 15 + outputTokens * 75) / 1_000_000;
}

function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

export async function reason(input: ReasonerInput): Promise<ReasonerResult> {
  const anthropic = getAnthropicClient();
  const start = Date.now();
  const userMsg = buildReasonerUserMessage(input);

  try {
    const resp = await anthropic.messages.create({
      model: MODELS.anthropicPremium,
      max_tokens: 4000,
      thinking: { type: "enabled", budget_tokens: 2000 },
      system: REASONER_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMsg }],
    });
    const text = extractText(resp.content);
    const output = validate(JSON.parse(extractJson(text)));
    const cost = estimateCost(resp.usage.input_tokens, resp.usage.output_tokens);
    return {
      output, modelUsed: MODELS.anthropicPremium,
      latencyMs: Date.now() - start, costUsd: cost, degraded: false,
    };
  } catch (primaryErr) {
    try {
      const resp = await anthropic.messages.create({
        model: MODELS.anthropicFallback,
        max_tokens: 1500,
        system: REASONER_SYSTEM_PROMPT,
        messages: [{ role: "user", content: userMsg }],
      });
      const text = extractText(resp.content);
      const output = validate(JSON.parse(extractJson(text)));
      const cost = estimateCost(resp.usage.input_tokens, resp.usage.output_tokens);
      return {
        output,
        modelUsed: `${MODELS.anthropicFallback} (fallback: ${primaryErr instanceof Error ? primaryErr.message.slice(0, 80) : "unknown"})`,
        latencyMs: Date.now() - start, costUsd: cost, degraded: true,
      };
    } catch (fallbackErr) {
      throw new Error(
        `reasoner failed primary (${primaryErr instanceof Error ? primaryErr.message : "?"}) and fallback (${fallbackErr instanceof Error ? fallbackErr.message : "?"})`,
      );
    }
  }
}
