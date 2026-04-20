"use client";
import Link from "next/link";
import { TrendingDown, TrendingUp } from "lucide-react";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import { AnimatedCounter } from "@/components/shared/animated-counter";
import { cn } from "@/lib/utils";

interface PortfolioStats {
  totalValue: number;
  dayChange: number;
  dayChangePct: number;
  topGainer: { symbol: string; changePct: number };
  topLoser: { symbol: string; changePct: number };
}

const SAMPLE: PortfolioStats = {
  totalValue: 184230.55,
  dayChange: 2840.12,
  dayChangePct: 1.56,
  topGainer: { symbol: "NVDA", changePct: 4.32 },
  topLoser: { symbol: "TSLA", changePct: -2.18 },
};

export function PortfolioSummaryWidget({ stats = SAMPLE }: { stats?: PortfolioStats } = {}) {
  const positive = stats.dayChange >= 0;

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <div className="text-muted text-xs">Total value</div>
        <div className="text-2xl font-semibold tracking-tight">
          $<AnimatedCounter value={stats.totalValue} format={(n) => formatPrice(n, 2)} />
        </div>
        <div className={cn("font-mono-numbers mt-1 flex items-center gap-1 text-sm", priceChangeColor(stats.dayChange))}>
          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          {positive ? "+" : ""}${formatPrice(Math.abs(stats.dayChange), 2)} ({formatPercent(stats.dayChangePct)})
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="border-border bg-background/40 rounded-md border p-2.5">
          <div className="text-muted text-[10px] uppercase tracking-wider">Top gainer</div>
          <div className="font-mono-numbers text-sm font-medium">{stats.topGainer.symbol}</div>
          <div className="text-success font-mono-numbers text-xs">
            {formatPercent(stats.topGainer.changePct)}
          </div>
        </div>
        <div className="border-border bg-background/40 rounded-md border p-2.5">
          <div className="text-muted text-[10px] uppercase tracking-wider">Top loser</div>
          <div className="font-mono-numbers text-sm font-medium">{stats.topLoser.symbol}</div>
          <div className="text-danger font-mono-numbers text-xs">
            {formatPercent(stats.topLoser.changePct)}
          </div>
        </div>
      </div>

      <Link
        href="/portfolio"
        className="border-border hover:bg-card-hover mt-auto rounded-md border px-3 py-1.5 text-center text-xs transition-colors"
      >
        Open portfolio →
      </Link>
    </div>
  );
}
