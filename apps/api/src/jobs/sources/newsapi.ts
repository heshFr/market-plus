import {
  fetchWithRetry,
  inferCategories,
  inferIndiaRelevance,
  inferSeverity,
  type RawEvent,
} from "./_shared.js";

interface NewsApiArticle {
  source: { id: string | null; name: string };
  title: string;
  description: string | null;
  url: string;
  publishedAt: string;
  content: string | null;
}

const NEWSAPI_BASE = "https://newsapi.org/v2";

const QUERIES = [
  '("Reserve Bank of India" OR RBI OR SEBI OR "Indian markets" OR Nifty OR Sensex)',
  '(crude OR Brent OR OPEC OR "oil price")',
  '("Federal Reserve" OR FOMC OR "interest rate" OR inflation)',
  '("Indian economy" OR "Indian rupee" OR "INR USD")',
];

export async function fetchNewsApi(): Promise<RawEvent[]> {
  const key = process.env.NEWSAPI_KEY;
  if (!key) {
    console.warn("[newsapi] NEWSAPI_KEY missing — skipping");
    return [];
  }
  const events: RawEvent[] = [];
  for (const q of QUERIES) {
    const params = new URLSearchParams({
      q,
      language: "en",
      sortBy: "publishedAt",
      pageSize: "30",
      apiKey: key,
    });
    const res = await fetchWithRetry(`${NEWSAPI_BASE}/everything?${params.toString()}`);
    if (!res || !res.ok) continue;
    const data = (await res.json()) as { articles?: NewsApiArticle[] };
    for (const a of data.articles ?? []) {
      if (!a.url || !a.title) continue;
      const occurredAt = new Date(a.publishedAt);
      if (Number.isNaN(occurredAt.getTime())) continue;
      events.push({
        source: "newsapi",
        sourceId: a.url,
        title: a.title,
        summary: a.description,
        url: a.url,
        occurredAt,
        regions: inferIndiaRelevance(a.title, a.description) ? ["in"] : ["global"],
        categories: inferCategories(a.title, a.description),
        severity: inferSeverity(a.title),
        rawPayload: a as unknown as Record<string, unknown>,
      });
    }
  }
  return events;
}
