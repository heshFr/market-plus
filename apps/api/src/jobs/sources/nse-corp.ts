import { fetchRss } from "./_rss.js";
import { inferCategories, inferSeverity, type RawEvent } from "./_shared.js";

// Public NSE announcements RSS (BSE-style — NSE doesn't expose a true public RSS;
// we use Moneycontrol's NSE corporate-actions feed as a stand-in. Replace with
// direct NSE feed when available.)
const FEEDS = [
  "https://www.moneycontrol.com/rss/results.xml",
  "https://www.moneycontrol.com/rss/announcements.xml",
];

export async function fetchNseCorp(): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  for (const url of FEEDS) {
    const items = await fetchRss(url);
    for (const it of items) {
      events.push({
        source: "nse_corp",
        sourceId: it.guid,
        title: it.title,
        summary: it.description || null,
        url: it.link,
        occurredAt: it.pubDate,
        regions: ["in"],
        categories: ["corp_action", ...inferCategories(it.title, it.description)].filter((v, i, a) => a.indexOf(v) === i),
        severity: inferSeverity(it.title),
        rawPayload: it as unknown as Record<string, unknown>,
      });
    }
  }
  return events;
}
