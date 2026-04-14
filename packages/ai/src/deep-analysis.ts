import { getAnthropicClient } from "./client.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import { buildDeepAnalysisPrompt, type DeepAnalysisContext } from "./prompts/deep-analysis.js";

export interface DeepAnalysisResult {
  eventSummary: string;
  historicalPatterns: string;
  multiAssetAnalysis: Array<{
    symbol: string;
    impact: "positive" | "negative" | "neutral";
    magnitude: number;
    reasoning: string;
    correlationEffects: string;
  }>;
  scenarios: Array<{
    name: string;
    probability: string;
    description: string;
    suggestedActions: string[];
  }>;
  watchlistAdditions: string[];
  timeframe: "immediate" | "short-term" | "medium-term";
  severity: "low" | "medium" | "high" | "critical";
}

export async function analyzeDeep(
  clusterId: string,
  context: DeepAnalysisContext,
): Promise<DeepAnalysisResult> {
  const cacheKey = `deep:${clusterId}`;
  const cached = await getCachedAnalysis<DeepAnalysisResult>(cacheKey);
  if (cached) return cached;

  const client = getAnthropicClient();
  const prompt = buildDeepAnalysisPrompt(context);

  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 3000,
    messages: [{ role: "user", content: prompt }],
  });

  const first = response.content[0];
  const text = first && first.type === "text" ? first.text : "";
  const parsed = JSON.parse(text);

  const result: DeepAnalysisResult = {
    eventSummary: parsed.event_summary,
    historicalPatterns: parsed.historical_patterns,
    multiAssetAnalysis: parsed.multi_asset_analysis.map((a: Record<string, unknown>) => ({
      symbol: a.symbol as string,
      impact: a.impact as "positive" | "negative" | "neutral",
      magnitude: a.magnitude as number,
      reasoning: a.reasoning as string,
      correlationEffects: a.correlation_effects as string,
    })),
    scenarios: parsed.scenarios.map((s: Record<string, unknown>) => ({
      name: s.name as string,
      probability: s.probability as string,
      description: s.description as string,
      suggestedActions: s.suggested_actions as string[],
    })),
    watchlistAdditions: parsed.watchlist_additions,
    timeframe: parsed.timeframe,
    severity: parsed.severity,
  };

  await setCachedAnalysis(cacheKey, result, 14400);
  return result;
}
