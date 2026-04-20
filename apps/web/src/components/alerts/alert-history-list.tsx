"use client";
import { BellRing } from "lucide-react";
import { AssetChip } from "@/components/shared/asset-chip";
import { formatRelativeTime } from "@/lib/format";
import type { AssetType } from "@marketpulse/shared";

export interface HistoryEntry {
  id: string;
  ruleName: string;
  symbol: string;
  assetType: AssetType;
  conditionMet: string;
  triggeredAt: string;
}

const now = Date.now();
const t = (ms: number) => new Date(now - ms).toISOString();

export const SAMPLE_HISTORY: HistoryEntry[] = [
  {
    id: "h1",
    ruleName: "AAPL breakout",
    symbol: "AAPL",
    assetType: "stock",
    conditionMet: "Price crossed above $245.00",
    triggeredAt: t(1000 * 60 * 8),
  },
  {
    id: "h2",
    ruleName: "BTC volatility spike",
    symbol: "BTC-USD",
    assetType: "crypto",
    conditionMet: "24h change exceeded +5.2%",
    triggeredAt: t(1000 * 60 * 47),
  },
  {
    id: "h3",
    ruleName: "S&P 500 sentiment turn",
    symbol: "^GSPC",
    assetType: "index",
    conditionMet: "AI sentiment crossed bearish threshold",
    triggeredAt: t(1000 * 60 * 95),
  },
  {
    id: "h4",
    ruleName: "NVDA momentum",
    symbol: "NVDA",
    assetType: "stock",
    conditionMet: "Price crossed above $880.00",
    triggeredAt: t(1000 * 60 * 60 * 3.5),
  },
  {
    id: "h5",
    ruleName: "EUR/USD range break",
    symbol: "EUR/USD",
    assetType: "forex",
    conditionMet: "Price fell below 1.0850",
    triggeredAt: t(1000 * 60 * 60 * 7),
  },
  {
    id: "h6",
    ruleName: "Gold all-time high watch",
    symbol: "GC=F",
    assetType: "commodity",
    conditionMet: "Price crossed above $2,480.00",
    triggeredAt: t(1000 * 60 * 60 * 14),
  },
  {
    id: "h7",
    ruleName: "BTC volatility spike",
    symbol: "BTC-USD",
    assetType: "crypto",
    conditionMet: "24h change exceeded +5.8%",
    triggeredAt: t(1000 * 60 * 60 * 28),
  },
  {
    id: "h8",
    ruleName: "TSLA earnings drop",
    symbol: "TSLA",
    assetType: "stock",
    conditionMet: "24h change fell below -8.0%",
    triggeredAt: t(1000 * 60 * 60 * 36),
  },
];

interface AlertHistoryListProps {
  entries?: HistoryEntry[];
}

export function AlertHistoryList({ entries = SAMPLE_HISTORY }: AlertHistoryListProps) {
  if (entries.length === 0) {
    return (
      <div className="border-border bg-card flex flex-col items-center justify-center rounded-lg border py-16">
        <BellRing className="text-muted mb-3 h-8 w-8 opacity-30" />
        <p className="text-muted text-sm">No alerts have triggered yet.</p>
      </div>
    );
  }

  return (
    <div className="border-border bg-card divide-border divide-y rounded-lg border">
      {entries.map((entry, i) => (
        <div key={entry.id} className="flex items-start gap-3 px-4 py-3">
          <div className="relative flex flex-col items-center">
            <div className="bg-warning/20 border-warning/40 flex h-7 w-7 items-center justify-center rounded-full border">
              <BellRing className="text-warning h-3.5 w-3.5" />
            </div>
            {i < entries.length - 1 && (
              <div className="bg-border absolute top-7 h-full w-px" />
            )}
          </div>
          <div className="min-w-0 flex-1 pb-1 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{entry.ruleName}</span>
              <AssetChip symbol={entry.symbol} type={entry.assetType} />
            </div>
            <p className="text-muted mt-0.5 text-xs">{entry.conditionMet}</p>
            <p className="text-muted mt-1 text-[11px]">{formatRelativeTime(entry.triggeredAt)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
