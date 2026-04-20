"use client";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useSSEStream } from "@/hooks/use-sse-stream";
import { useRealtimeStore } from "@/stores/realtime-store";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import { AssetChip } from "@/components/shared/asset-chip";
import { Sparkline } from "@/components/charts/sparkline";
import { cn } from "@/lib/utils";
import type { AssetType } from "@marketpulse/shared";

interface WatchlistItem {
  symbol: string;
  type: AssetType;
}

const DEFAULT_ITEMS: WatchlistItem[] = [
  { symbol: "AAPL", type: "stock" },
  { symbol: "MSFT", type: "stock" },
  { symbol: "GOOGL", type: "stock" },
  { symbol: "NVDA", type: "stock" },
  { symbol: "TSLA", type: "stock" },
  { symbol: "BTC-USD", type: "crypto" },
  { symbol: "ETH-USD", type: "crypto" },
  { symbol: "^GSPC", type: "index" },
];

function makeFakeSpark(seed: number, points = 24) {
  const out: number[] = [];
  let v = 100;
  for (let i = 0; i < points; i++) {
    const noise = Math.sin((i + seed) * 0.7) * 2 + (Math.cos(seed) * 0.5);
    v += noise;
    out.push(v);
  }
  return out;
}

export function WatchlistWidget({ items = DEFAULT_ITEMS }: { items?: WatchlistItem[] } = {}) {
  const symbols = useMemo(() => items.map((i) => i.symbol), [items]);
  useSSEStream(symbols);
  const prices = useRealtimeStore((s) => s.prices);

  return (
    <ul className="divide-border divide-y">
      {items.map((item, i) => {
        const tick = prices.get(item.symbol);
        const spark = useMemo(() => makeFakeSpark(i + item.symbol.length), [i, item.symbol]);
        return (
          <li key={item.symbol}>
            <Link
              href={`/asset/${encodeURIComponent(item.symbol)}`}
              className="hover:bg-card-hover/40 flex items-center justify-between gap-3 rounded-md px-1 py-2 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-2">
                <AssetChip symbol={item.symbol} type={item.type} />
              </div>
              <Sparkline data={spark} width={60} height={20} />
              <div className="text-right">
                {tick ? (
                  <>
                    <div className="font-mono-numbers text-foreground text-sm">
                      ${formatPrice(tick.price, tick.price < 1 ? 6 : 2)}
                    </div>
                    <div
                      className={cn(
                        "font-mono-numbers text-[11px]",
                        priceChangeColor(tick.changePct),
                      )}
                    >
                      {formatPercent(tick.changePct)}
                    </div>
                  </>
                ) : (
                  <span className="skeleton inline-block h-4 w-16 rounded" />
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
