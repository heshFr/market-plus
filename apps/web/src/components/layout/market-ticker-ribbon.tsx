"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useSSEStream } from "@/hooks/use-sse-stream";
import { useRealtimeStore } from "@/stores/realtime-store";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import { cn } from "@/lib/utils";

const TICKER_SYMBOLS = [
  "^GSPC",
  "^DJI",
  "^IXIC",
  "^FTSE",
  "^N225",
  "^HSI",
  "^GDAXI",
  "GC=F",
  "CL=F",
  "BTC-USD",
  "ETH-USD",
  "SOL-USD",
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
];

const SYMBOL_LABELS: Record<string, string> = {
  "^GSPC": "S&P 500",
  "^DJI": "Dow Jones",
  "^IXIC": "NASDAQ",
  "^FTSE": "FTSE 100",
  "^N225": "Nikkei",
  "^HSI": "Hang Seng",
  "^GDAXI": "DAX",
  "GC=F": "Gold",
  "CL=F": "Crude Oil",
};

export function MarketTickerRibbon() {
  useSSEStream(TICKER_SYMBOLS);
  const prices = useRealtimeStore((s) => s.prices);

  // Repeat the items twice so the CSS marquee animation can loop seamlessly
  const items = [...TICKER_SYMBOLS, ...TICKER_SYMBOLS];

  return (
    <div
      className="border-border bg-card/40 relative overflow-hidden border-b"
      style={{ ["--ticker-duration" as string]: "60s" }}
    >
      <div className="ticker-scroll flex w-max items-center gap-8 py-2">
        {items.map((symbol, i) => {
          const tick = prices.get(symbol);
          const label = SYMBOL_LABELS[symbol] ?? symbol;
          return (
            <Link
              key={`${symbol}-${i}`}
              href={`/asset/${encodeURIComponent(symbol)}`}
              className="text-muted hover:text-foreground inline-flex items-center gap-2 px-3 text-xs whitespace-nowrap transition-colors"
            >
              <span className="font-medium">{label}</span>
              {tick ? (
                <>
                  <span className="font-mono-numbers text-foreground">
                    ${formatPrice(tick.price, tick.price < 1 ? 6 : 2)}
                  </span>
                  <span className={cn("font-mono-numbers", priceChangeColor(tick.changePct))}>
                    {formatPercent(tick.changePct)}
                  </span>
                </>
              ) : (
                <span className="skeleton inline-block h-3 w-16 rounded" />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
