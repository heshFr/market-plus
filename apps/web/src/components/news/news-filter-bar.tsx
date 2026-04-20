"use client";
import { cn } from "@/lib/utils";
import type { SentimentLabel, AssetType } from "@marketpulse/shared";

export type SentimentFilter = SentimentLabel | "all";
export type AssetTypeFilter = AssetType | "all";

interface NewsFilterBarProps {
  sentiment: SentimentFilter;
  assetType: AssetTypeFilter;
  source: string;
  sources: string[];
  onSentimentChange: (v: SentimentFilter) => void;
  onAssetTypeChange: (v: AssetTypeFilter) => void;
  onSourceChange: (v: string) => void;
  totalCount: number;
  filteredCount: number;
}

const sentimentOptions: { value: SentimentFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "bullish", label: "Bullish" },
  { value: "bearish", label: "Bearish" },
  { value: "neutral", label: "Neutral" },
];

const sentimentActiveClass: Record<SentimentFilter, string> = {
  all: "bg-accent text-white",
  bullish: "bg-success-muted text-success",
  bearish: "bg-danger-muted text-danger",
  neutral: "bg-warning-muted text-warning",
};

const assetTypeOptions: { value: AssetTypeFilter; label: string }[] = [
  { value: "all", label: "All Assets" },
  { value: "stock", label: "Stocks" },
  { value: "crypto", label: "Crypto" },
  { value: "forex", label: "Forex" },
  { value: "commodity", label: "Commodities" },
  { value: "index", label: "Indices" },
];

export function NewsFilterBar({
  sentiment,
  assetType,
  source,
  sources,
  onSentimentChange,
  onAssetTypeChange,
  onSourceChange,
  totalCount,
  filteredCount,
}: NewsFilterBarProps) {
  return (
    <div className="bg-card border-border flex flex-col gap-3 rounded-lg border px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          {sentimentOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSentimentChange(opt.value)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                sentiment === opt.value
                  ? sentimentActiveClass[opt.value]
                  : "text-muted hover:text-foreground hover:bg-card-hover",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="bg-border h-4 w-px" />

        <select
          value={assetType}
          onChange={(e) => onAssetTypeChange(e.target.value as AssetTypeFilter)}
          className="bg-card-hover border-border text-foreground rounded-md border px-2.5 py-1 text-xs outline-none focus:ring-1 focus:ring-accent/40"
        >
          {assetTypeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={source}
          onChange={(e) => onSourceChange(e.target.value)}
          className="bg-card-hover border-border text-foreground rounded-md border px-2.5 py-1 text-xs outline-none focus:ring-1 focus:ring-accent/40"
        >
          <option value="all">All Sources</option>
          {sources.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <span className="text-muted ml-auto text-xs">
          {filteredCount === totalCount ? (
            <>{totalCount} articles</>
          ) : (
            <>
              {filteredCount} of {totalCount}
            </>
          )}
        </span>
      </div>
    </div>
  );
}
