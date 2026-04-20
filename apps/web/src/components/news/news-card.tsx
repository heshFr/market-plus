"use client";
import { useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { SentimentBadge } from "@/components/news/sentiment-badge";
import { AssetChip } from "@/components/shared/asset-chip";
import { AiAnalysisPanel } from "@/components/news/ai-analysis-panel";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SentimentLabel, AssetType } from "@marketpulse/shared";

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: string;
  sentiment: SentimentLabel;
  sentimentScore: number;
  assets: { symbol: string; type: AssetType }[];
  aiAnalysis?: {
    summary: string;
    impactScore: number;
    timeframe: "immediate" | "short-term" | "medium-term";
    keyPoints: string[];
    riskLevel: "low" | "medium" | "high" | "critical";
  };
}

interface NewsCardProps {
  item: NewsItem;
}

export function NewsCard({ item }: NewsCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="border-border border-b last:border-b-0">
      <div
        className={cn(
          "hover:bg-card-hover/50 cursor-pointer rounded-md px-3 py-3 transition-colors",
          expanded && "bg-card-hover/30",
        )}
        onClick={() => setExpanded((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && setExpanded((v) => !v)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-foreground line-clamp-2 text-sm font-medium leading-snug">
              {item.title}
            </p>
            <p className="text-muted mt-1 line-clamp-2 text-xs leading-relaxed">{item.summary}</p>
            <div className="text-muted mt-1.5 flex items-center gap-2 text-[11px]">
              <span className="font-medium">{item.source}</span>
              <span className="opacity-40">·</span>
              <span>{formatRelativeTime(item.publishedAt)}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <SentimentBadge sentiment={item.sentiment} score={item.sentimentScore} />
              {item.assets.map((a) => (
                <AssetChip key={a.symbol} symbol={a.symbol} type={a.type} />
              ))}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2 pt-0.5">
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-muted hover:text-foreground transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {item.aiAnalysis && (
              <ChevronDown
                className={cn(
                  "text-muted h-4 w-4 transition-transform duration-200",
                  expanded && "rotate-180",
                )}
              />
            )}
          </div>
        </div>
      </div>
      {expanded && item.aiAnalysis && (
        <AiAnalysisPanel analysis={item.aiAnalysis} sentiment={item.sentiment} />
      )}
    </article>
  );
}
