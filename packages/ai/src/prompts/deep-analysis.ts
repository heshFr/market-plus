export interface DeepAnalysisContext {
  articles: Array<{ title: string; content: string; publishedAt: string }>;
  affectedSymbols: string[];
  currentPrices: Record<string, number>;
  recentTrends: Record<string, string>;
}

export function buildDeepAnalysisPrompt(ctx: DeepAnalysisContext): string {
  const articlesText = ctx.articles
    .map((a, i) => `[${i + 1}] ${a.title} (${a.publishedAt})\n${a.content}`)
    .join("\n\n");

  const priceContext = Object.entries(ctx.currentPrices)
    .map(([s, p]) => `${s}: $${p}`)
    .join(", ");

  const trendContext = Object.entries(ctx.recentTrends)
    .map(([s, t]) => `${s}: ${t}`)
    .join("; ");

  return `You are a world-class financial analyst performing deep event analysis. Multiple high-impact articles have clustered around a single theme.

Related Articles:
${articlesText}

Affected Assets: ${ctx.affectedSymbols.join(", ")}
Current Prices: ${priceContext}
Recent Trends: ${trendContext}

Provide a comprehensive analysis in this JSON format:
{
  "event_summary": "<What happened and why it matters, 2-3 sentences>",
  "historical_patterns": "<Reference 2-3 similar historical events and their market impact with specific numbers>",
  "multi_asset_analysis": [
    {
      "symbol": "<symbol>",
      "impact": "<positive|negative|neutral>",
      "magnitude": "<1-10 scale>",
      "reasoning": "<Detailed analysis of impact on this specific asset>",
      "correlation_effects": "<How this asset's movement may affect correlated assets>"
    }
  ],
  "scenarios": [
    {
      "name": "<scenario name>",
      "probability": "<percentage>",
      "description": "<What happens in this scenario>",
      "suggested_actions": ["<action 1>", "<action 2>"]
    }
  ],
  "watchlist_additions": ["<symbols worth monitoring that aren't in the affected list>"],
  "timeframe": "<immediate|short-term|medium-term>",
  "severity": "<low|medium|high|critical>"
}

Be bold in your analysis. Use specific historical examples with dates and numbers. This analysis is for experienced traders who want signal, not noise.`;
}
