import {
  fetchWithRetry,
  inferCategories,
  inferSeverity,
  type RawEvent,
} from "./_shared.js";

interface MarketauxArticle {
  uuid: string;
  title: string;
  description: string | null;
  url: string;
  published_at: string;
  source: string;
  entities?: Array<{ symbol: string; name: string; country?: string }>;
}

const MARKETAUX_BASE = "https://api.marketaux.com/v1";

export async function fetchMarketaux(): Promise<RawEvent[]> {
  const key = process.env.MARKETAUX_API_KEY;
  if (!key) {
    console.warn("[marketaux] MARKETAUX_API_KEY missing — skipping");
    return [];
  }
  const events: RawEvent[] = [];

  // India-specific call
  const params = new URLSearchParams({
    countries: "in",
    language: "en",
    filter_entities: "true",
    limit: "50",
    api_token: key,
  });
  const res = await fetchWithRetry(`${MARKETAUX_BASE}/news/all?${params.toString()}`);
  if (!res || !res.ok) return events;
  const data = (await res.json()) as { data?: MarketauxArticle[] };
  for (const a of data.data ?? []) {
    if (!a.url || !a.title) continue;
    const occurredAt = new Date(a.published_at);
    if (Number.isNaN(occurredAt.getTime())) continue;
    events.push({
      source: "marketaux",
      sourceId: a.uuid,
      title: a.title,
      summary: a.description,
      url: a.url,
      occurredAt,
      regions: ["in"],
      categories: inferCategories(a.title, a.description),
      severity: inferSeverity(a.title),
      rawPayload: a as unknown as Record<string, unknown>,
    });
  }
  return events;
}
