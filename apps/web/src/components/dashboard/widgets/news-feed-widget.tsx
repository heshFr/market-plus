"use client";
import { ExternalLink } from "lucide-react";
import { SentimentBadge } from "@/components/news/sentiment-badge";
import { AssetChip } from "@/components/shared/asset-chip";
import { formatRelativeTime } from "@/lib/format";
import type { SentimentLabel, AssetType } from "@marketpulse/shared";

interface NewsItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  sentiment: SentimentLabel;
  sentimentScore: number;
  assets: { symbol: string; type: AssetType }[];
}

const SAMPLE_NEWS: NewsItem[] = [
  {
    id: "1",
    title: "Fed signals patient stance as inflation cools further",
    source: "Reuters",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.62,
    assets: [
      { symbol: "^GSPC", type: "index" },
      { symbol: "^IXIC", type: "index" },
    ],
  },
  {
    id: "2",
    title: "NVIDIA unveils next-gen Blackwell chips, demand outlook strong",
    source: "Bloomberg",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 38).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.81,
    assets: [{ symbol: "NVDA", type: "stock" }],
  },
  {
    id: "3",
    title: "Crude oil slides as OPEC+ delays production cuts",
    source: "WSJ",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 92).toISOString(),
    sentiment: "bearish",
    sentimentScore: -0.55,
    assets: [{ symbol: "CL=F", type: "commodity" }],
  },
  {
    id: "4",
    title: "Bitcoin reclaims key resistance amid ETF inflow surge",
    source: "CoinDesk",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 130).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.48,
    assets: [{ symbol: "BTC-USD", type: "crypto" }],
  },
  {
    id: "5",
    title: "European banks face renewed scrutiny over commercial real estate exposure",
    source: "FT",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 220).toISOString(),
    sentiment: "neutral",
    sentimentScore: -0.05,
    assets: [{ symbol: "^FTSE", type: "index" }],
  },
];

export function NewsFeedWidget({ items = SAMPLE_NEWS }: { items?: NewsItem[] } = {}) {
  return (
    <ul className="divide-border divide-y">
      {items.map((item) => (
        <li key={item.id} className="py-2.5">
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="hover:bg-card-hover/40 group block rounded-md px-1 py-1 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-foreground line-clamp-2 text-sm leading-snug font-medium">
                  {item.title}
                </div>
                <div className="text-muted mt-1 flex items-center gap-2 text-[11px]">
                  <span>{item.source}</span>
                  <span>·</span>
                  <span>{formatRelativeTime(item.publishedAt)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <SentimentBadge sentiment={item.sentiment} score={item.sentimentScore} />
                  {item.assets.map((a) => (
                    <AssetChip key={a.symbol} symbol={a.symbol} type={a.type} />
                  ))}
                </div>
              </div>
              <ExternalLink className="text-muted h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}
