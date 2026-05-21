import {
  fetchWithRetry,
  inferCategories,
  inferIndiaRelevance,
  inferSeverity,
  type RawEvent,
} from "./_shared.js";

interface GNewsArticle {
  title: string;
  description: string | null;
  content: string | null;
  url: string;
  publishedAt: string;
  source: { name: string; url: string };
}

const GNEWS_BASE = "https://gnews.io/api/v4";

const QUERIES = [
  "RBI OR SEBI OR Nifty",
  "Indian economy",
  "crude oil OR OPEC",
  "interest rate OR inflation",
];

export async function fetchGNews(): Promise<RawEvent[]> {
  const key = process.env.GNEWS_API_KEY;
  if (!key) {
    console.warn("[gnews] GNEWS_API_KEY missing — skipping");
    return [];
  }
  const events: RawEvent[] = [];
  for (const q of QUERIES) {
    const params = new URLSearchParams({
      q,
      lang: "en",
      max: "20",
      sortby: "publishedAt",
      apikey: key,
    });
    const res = await fetchWithRetry(`${GNEWS_BASE}/search?${params.toString()}`);
    if (!res || !res.ok) continue;
    const data = (await res.json()) as { articles?: GNewsArticle[] };
    for (const a of data.articles ?? []) {
      if (!a.url || !a.title) continue;
      const occurredAt = new Date(a.publishedAt);
      if (Number.isNaN(occurredAt.getTime())) continue;
      events.push({
        source: "gnews",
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
