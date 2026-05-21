import { fetchRss } from "./_rss.js";
import { inferSeverity, type RawEvent } from "./_shared.js";

const FEEDS = [
  "https://www.rbi.org.in/pressreleases_rss.xml",
  "https://www.rbi.org.in/notifications_rss.xml",
];

export async function fetchRbi(): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  for (const url of FEEDS) {
    const items = await fetchRss(url);
    for (const it of items) {
      events.push({
        source: "rbi",
        sourceId: it.guid,
        title: it.title,
        summary: it.description || null,
        url: it.link,
        occurredAt: it.pubDate,
        regions: ["in"],
        categories: ["macro", "regulatory"],
        severity: inferSeverity(it.title),
        rawPayload: it as unknown as Record<string, unknown>,
      });
    }
  }
  return events;
}
