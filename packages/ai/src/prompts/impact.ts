export interface ImpactContext {
  title: string;
  content: string;
  affectedSymbols: string[];
  currentPrices: Record<string, number>;
}

export function buildImpactPrompt(ctx: ImpactContext): string {
  const priceContext = Object.entries(ctx.currentPrices)
    .map(([s, p]) => `${s}: $${p}`)
    .join(", ");

  return `You are a senior financial analyst. Analyze this high-impact news event and provide a structured impact assessment.

Article: ${ctx.title}
Content: ${ctx.content}
Affected Assets: ${ctx.affectedSymbols.join(", ")}
Current Prices: ${priceContext}

Respond with ONLY valid JSON in this exact format:
{
  "impact_summary": "<2-3 sentence explanation of why this matters and what to expect>",
  "affected_assets": [
    {
      "symbol": "<symbol>",
      "impact": "<positive|negative|neutral>",
      "reasoning": "<1 sentence explaining the specific impact on this asset>"
    }
  ],
  "timeframe": "<immediate|short-term|medium-term>",
  "severity": "<low|medium|high|critical>"
}

Be specific and actionable. Reference actual market mechanics. Do not hedge excessively.`;
}
