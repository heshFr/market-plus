import { fetchRss } from "./_rss.js";
import { type RawEvent } from "./_shared.js";

const FEEDS = ["https://www.sebi.gov.in/sebirss.xml"];

export async function fetchSebi(): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  for (const url of FEEDS) {
    const items = await fetchRss(url);
    for (const it of items) {
      events.push({
        source: "sebi",
        sourceId: it.guid,
        title: it.title,
        summary: it.description || null,
        url: it.link,
        occurredAt: it.pubDate,
        regions: ["in"],
        categories: ["regulatory"],
        severity: "high",
        rawPayload: it as unknown as Record<string, unknown>,
      });
    }
  }
  return events;
}
