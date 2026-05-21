import { fetchWithRetry } from "./_shared.js";

export interface RssItem {
  title: string;
  link: string;
  description: string;
  pubDate: Date;
  guid: string;
}

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function pick(item: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = item.match(re);
  return m && m[1] ? decode(m[1]) : "";
}

export async function fetchRss(url: string): Promise<RssItem[]> {
  const res = await fetchWithRetry(url);
  if (!res || !res.ok) return [];
  const xml = await res.text();
  const items: RssItem[] = [];
  const itemBlocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of itemBlocks) {
    const title = pick(block, "title");
    const link = pick(block, "link");
    const description = pick(block, "description");
    const pubDateRaw = pick(block, "pubDate") || pick(block, "dc:date");
    const guid = pick(block, "guid") || link;
    if (!title || !link) continue;
    const pubDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
    items.push({
      title,
      link,
      description,
      pubDate: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
      guid,
    });
  }
  // Atom-style feeds
  if (items.length === 0) {
    const entryBlocks = xml.match(/<entry[\s\S]*?<\/entry>/gi) ?? [];
    for (const block of entryBlocks) {
      const title = pick(block, "title");
      const link = (block.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "").trim();
      const description = pick(block, "summary") || pick(block, "content");
      const pubDateRaw = pick(block, "updated") || pick(block, "published");
      const guid = pick(block, "id") || link;
      if (!title || !link) continue;
      const pubDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
      items.push({
        title,
        link,
        description,
        pubDate: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
        guid,
      });
    }
  }
  return items;
}
