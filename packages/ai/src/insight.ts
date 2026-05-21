import { callModel } from "./router.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import { INSIGHT_SYSTEM_PROMPT, buildInsightUserMessage } from "./prompts/insight.js";

export type InsightInput = {
  eventId: string;
  eventTitle: string;
  eventSummary: string | null;
  categories: string[];
  regions: string[];
  symbol: string;
  assetName: string;
  assetType: string;
  priceSnapshot?: string;
  sentimentSnapshot?: string;
};

export type InsightOutput = {
  direction: "up" | "down" | "unclear";
  time_horizon: "intraday" | "short" | "medium" | "long";
  confidence_score: number;
  confidence_level: "high" | "medium" | "low";
  explanation_beginner: string;
  explanation_expert: string;
  invalidation_conditions: string;
  historical_precedent: string;
  modelUsed: string;
  cached: boolean;
};

const VALID_DIRECTIONS = new Set(["up", "down", "unclear"]);
const VALID_HORIZONS = new Set(["intraday", "short", "medium", "long"]);
const VALID_LEVELS = new Set(["high", "medium", "low"]);
const FORBIDDEN_WORDS = ["buy", "sell", "invest in", "recommend"];

const TTL_SECONDS = 15 * 60;

function cacheKey(input: InsightInput, model: string): string {
  return `ai:insight:${model}:${input.symbol}:${input.eventId}`;
}

function extractJson(raw: string): string {
  // Models occasionally wrap JSON in code fences despite instructions
  const fenced = raw.match(/```(?:json)?\s*([\s\S]+?)\s*```/);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) return raw.slice(firstBrace, lastBrace + 1);
  return raw.trim();
}

function validateAndNormalize(parsed: unknown): Omit<InsightOutput, "modelUsed" | "cached"> {
  if (!parsed || typeof parsed !== "object") throw new Error("AI returned non-object");
  const p = parsed as Record<string, unknown>;

  const direction = String(p.direction ?? "").toLowerCase();
  const time_horizon = String(p.time_horizon ?? "").toLowerCase();
  const confidence_score_raw = Number(p.confidence_score ?? 0);
  const confidence_level = String(p.confidence_level ?? "").toLowerCase();
  const explanation_beginner = String(p.explanation_beginner ?? "").trim();
  const explanation_expert = String(p.explanation_expert ?? "").trim();
  const invalidation_conditions = String(p.invalidation_conditions ?? "").trim();
  const historical_precedent = String(p.historical_precedent ?? "No strong precedent").trim();

  if (!VALID_DIRECTIONS.has(direction)) throw new Error(`invalid direction: ${direction}`);
  if (!VALID_HORIZONS.has(time_horizon)) throw new Error(`invalid time_horizon: ${time_horizon}`);
  if (!VALID_LEVELS.has(confidence_level)) throw new Error(`invalid confidence_level: ${confidence_level}`);
  if (!explanation_beginner || !explanation_expert) throw new Error("missing explanation");

  const score = Math.max(0, Math.min(1, isFinite(confidence_score_raw) ? confidence_score_raw : 0));

  // Apply spec §8.2 floor: low-confidence results become "unclear"
  const finalDirection = score < 0.3 ? "unclear" : (direction as "up" | "down" | "unclear");

  // Hard guard against forbidden words slipping through
  const beginnerLower = explanation_beginner.toLowerCase();
  for (const word of FORBIDDEN_WORDS) {
    if (beginnerLower.includes(word)) {
      throw new Error(`forbidden word in beginner explanation: ${word}`);
    }
  }

  return {
    direction: finalDirection,
    time_horizon: time_horizon as InsightOutput["time_horizon"],
    confidence_score: score,
    confidence_level: confidence_level as InsightOutput["confidence_level"],
    explanation_beginner,
    explanation_expert,
    invalidation_conditions: invalidation_conditions || "n/a",
    historical_precedent,
  };
}

export async function generateInsight(input: InsightInput): Promise<InsightOutput> {
  const userMessage = buildInsightUserMessage(input);

  // Cache key uses 'auto' since both models are interchangeable for cache purposes
  const key = cacheKey(input, "auto");
  const cached = await getCachedAnalysis<InsightOutput>(key);
  if (cached) return { ...cached, cached: true };

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const result = await callModel(
        [
          { role: "system", content: INSIGHT_SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        { maxTokens: 800, temperature: 0.3, responseFormat: "json_object" },
      );

      const jsonText = extractJson(result.text);
      const parsed = JSON.parse(jsonText) as unknown;
      const validated = validateAndNormalize(parsed);

      const out: InsightOutput = { ...validated, modelUsed: result.modelUsed, cached: false };
      await setCachedAnalysis(key, out, TTL_SECONDS);
      return out;
    } catch (err) {
      lastError = err;
      console.warn(`[insight] attempt ${attempt}/2 failed: ${err instanceof Error ? err.message : err}`);
    }
  }

  throw new Error(
    `generateInsight failed after retries: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}
