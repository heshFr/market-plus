import { getAnthropicClient } from "./client.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import { buildSentimentPrompt } from "./prompts/sentiment.js";

export interface SentimentResult {
  score: number;
  label: "bearish" | "neutral" | "bullish";
  confidence: number;
  affected_symbols: string[];
}

export async function analyzeSentiment(
  articleId: string,
  title: string,
  snippet: string,
): Promise<SentimentResult> {
  const cacheKey = `sentiment:${articleId}`;
  const cached = await getCachedAnalysis<SentimentResult>(cacheKey);
  if (cached) return cached;

  const client = getAnthropicClient();
  const prompt = buildSentimentPrompt(title, snippet);

  const response = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 300,
    messages: [{ role: "user", content: prompt }],
  });

  const first = response.content[0];
  const text = first && first.type === "text" ? first.text : "";
  const result = JSON.parse(text) as SentimentResult;

  if (result.score > 0.3) result.label = "bullish";
  else if (result.score < -0.3) result.label = "bearish";
  else result.label = "neutral";

  await setCachedAnalysis(cacheKey, result, 900);
  return result;
}

export async function analyzeSentimentBatch(
  articles: Array<{ id: string; title: string; snippet: string }>,
): Promise<Map<string, SentimentResult>> {
  const results = new Map<string, SentimentResult>();
  const uncached: typeof articles = [];

  for (const article of articles) {
    const cached = await getCachedAnalysis<SentimentResult>(`sentiment:${article.id}`);
    if (cached) {
      results.set(article.id, cached);
    } else {
      uncached.push(article);
    }
  }

  const batchSize = 5;
  for (let i = 0; i < uncached.length; i += batchSize) {
    const batch = uncached.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((a) => analyzeSentiment(a.id, a.title, a.snippet)),
    );
    batch.forEach((a, idx) => results.set(a.id, batchResults[idx]!));
  }

  return results;
}
