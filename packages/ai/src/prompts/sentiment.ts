export function buildSentimentPrompt(title: string, snippet: string): string {
  return `You are a financial market sentiment analyzer. Analyze the following news article and provide a sentiment assessment.

Article Title: ${title}
Article Snippet: ${snippet}

Respond with ONLY valid JSON in this exact format:
{
  "score": <number from -1.0 (extremely bearish) to 1.0 (extremely bullish)>,
  "label": "<bearish|neutral|bullish>",
  "confidence": <number from 0.0 to 1.0>,
  "affected_symbols": [<array of stock/crypto/forex symbols likely affected, e.g. "AAPL", "BTC-USD", "EUR/USD">]
}

Rules:
- Score between -0.3 and 0.3 = neutral
- Score below -0.3 = bearish
- Score above 0.3 = bullish
- Only include symbols you are highly confident are affected
- If no specific assets are clearly affected, return empty array`;
}
