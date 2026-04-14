import { getAnthropicClient } from "./client.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import { buildImpactPrompt, type ImpactContext } from "./prompts/impact.js";
import type { AffectedAsset } from "@marketpulse/shared";

export interface ImpactResult {
  impactSummary: string;
  affectedAssets: AffectedAsset[];
  timeframe: "immediate" | "short-term" | "medium-term";
  severity: "low" | "medium" | "high" | "critical";
}

export async function analyzeImpact(
  articleId: string,
  context: ImpactContext,
): Promise<ImpactResult> {
  const cacheKey = `impact:${articleId}`;
  const cached = await getCachedAnalysis<ImpactResult>(cacheKey);
  if (cached) return cached;

  const client = getAnthropicClient();
  const prompt = buildImpactPrompt(context);

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });

  const first = response.content[0];
  const text = first && first.type === "text" ? first.text : "";
  const parsed = JSON.parse(text);

  const result: ImpactResult = {
    impactSummary: parsed.impact_summary,
    affectedAssets: parsed.affected_assets.map((a: { symbol: string; impact: string; reasoning: string }) => ({
      symbol: a.symbol,
      impact: a.impact as "positive" | "negative" | "neutral",
      reasoning: a.reasoning,
    })),
    timeframe: parsed.timeframe,
    severity: parsed.severity,
  };

  await setCachedAnalysis(cacheKey, result, 3600);
  return result;
}
