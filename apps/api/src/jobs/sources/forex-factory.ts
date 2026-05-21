import { fetchRss } from "./_rss.js";
import { type RawEvent } from "./_shared.js";

const FEEDS = ["https://nfs.faireconomy.media/ff_calendar_thisweek.xml"];

export async function fetchForexFactory(): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  for (const url of FEEDS) {
    const items = await fetchRss(url);
    for (const it of items) {
      events.push({
        source: "forexfactory",
        sourceId: it.guid,
        title: it.title,
        summary: it.description || null,
        url: it.link,
        occurredAt: it.pubDate,
        regions: ["global"],
        categories: ["macro"],
        severity: "medium",
        rawPayload: it as unknown as Record<string, unknown>,
      });
    }
  }
  return events;
}
