import { fetchRss } from "./_rss.js";
import { inferCategories, inferSeverity, type RawEvent } from "./_shared.js";

const FEEDS = [
  "https://www.bseindia.com/data/xml/notices.xml",
  "https://www.moneycontrol.com/rss/buzzingstocks.xml",
];

export async function fetchBseCorp(): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  for (const url of FEEDS) {
    const items = await fetchRss(url);
    for (const it of items) {
      events.push({
        source: "bse_corp",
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
