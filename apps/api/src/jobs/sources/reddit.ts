import { fetchWithRetry, inferCategories, inferSeverity, type RawEvent } from "./_shared.js";

interface RedditChild {
  data: {
    id: string;
    title: string;
    selftext: string;
    permalink: string;
    url: string;
    created_utc: number;
    score: number;
    num_comments: number;
    subreddit: string;
  };
}

interface RedditListing {
  data: { children: RedditChild[] };
}

const SUBS = ["IndianStockMarket", "IndiaInvestments", "stocks"];
const MIN_SCORE = 10;

export async function fetchReddit(): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  for (const sub of SUBS) {
    const res = await fetchWithRetry(
      `https://www.reddit.com/r/${sub}/new.json?limit=30`,
      { headers: { "User-Agent": "MarketPulse/1.0 (event ingestion)" } },
    );
    if (!res || !res.ok) continue;
    const data = (await res.json()) as RedditListing;
    for (const c of data.data?.children ?? []) {
      const p = c.data;
      if (p.score < MIN_SCORE) continue;
      const occurredAt = new Date(p.created_utc * 1000);
      const summary = p.selftext ? p.selftext.slice(0, 600) : null;
      events.push({
        source: "reddit",
        sourceId: p.id,
        title: p.title,
        summary,
        url: `https://reddit.com${p.permalink}`,
        occurredAt,
        regions: ["in"],
        categories: inferCategories(p.title, summary),
        severity: inferSeverity(p.title),
        rawPayload: p as unknown as Record<string, unknown>,
      });
    }
  }
  return events;
}
