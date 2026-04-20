"use client";

import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssetType } from "@marketpulse/shared";

interface SuggestedAsset {
  symbol: string;
  name: string;
  type: AssetType;
}

const SUGGESTED: Record<AssetType, SuggestedAsset[]> = {
  stock: [
    { symbol: "AAPL", name: "Apple", type: "stock" },
    { symbol: "MSFT", name: "Microsoft", type: "stock" },
    { symbol: "GOOGL", name: "Alphabet", type: "stock" },
    { symbol: "NVDA", name: "NVIDIA", type: "stock" },
    { symbol: "TSLA", name: "Tesla", type: "stock" },
    { symbol: "AMZN", name: "Amazon", type: "stock" },
    { symbol: "META", name: "Meta", type: "stock" },
    { symbol: "BRK.B", name: "Berkshire", type: "stock" },
  ],
  crypto: [
    { symbol: "BTC-USD", name: "Bitcoin", type: "crypto" },
    { symbol: "ETH-USD", name: "Ethereum", type: "crypto" },
    { symbol: "SOL-USD", name: "Solana", type: "crypto" },
    { symbol: "BNB-USD", name: "BNB", type: "crypto" },
    { symbol: "XRP-USD", name: "XRP", type: "crypto" },
    { symbol: "AVAX-USD", name: "Avalanche", type: "crypto" },
  ],
  forex: [
    { symbol: "EUR/USD", name: "Euro / USD", type: "forex" },
    { symbol: "GBP/USD", name: "Pound / USD", type: "forex" },
    { symbol: "USD/JPY", name: "USD / Yen", type: "forex" },
    { symbol: "AUD/USD", name: "Aussie / USD", type: "forex" },
    { symbol: "USD/CHF", name: "USD / Franc", type: "forex" },
  ],
  commodity: [
    { symbol: "GC=F", name: "Gold", type: "commodity" },
    { symbol: "SI=F", name: "Silver", type: "commodity" },
    { symbol: "CL=F", name: "Crude Oil", type: "commodity" },
    { symbol: "NG=F", name: "Natural Gas", type: "commodity" },
    { symbol: "HG=F", name: "Copper", type: "commodity" },
  ],
  index: [
    { symbol: "^GSPC", name: "S&P 500", type: "index" },
    { symbol: "^IXIC", name: "NASDAQ", type: "index" },
    { symbol: "^DJI", name: "Dow Jones", type: "index" },
    { symbol: "^FTSE", name: "FTSE 100", type: "index" },
    { symbol: "^GDAXI", name: "DAX", type: "index" },
    { symbol: "^N225", name: "Nikkei 225", type: "index" },
  ],
};

const TYPE_LABELS: Record<AssetType, string> = {
  stock: "Stocks",
  crypto: "Crypto",
  forex: "Forex",
  commodity: "Commodities",
  index: "Indices",
};

const TYPE_COLORS: Record<AssetType, string> = {
  stock: "text-accent",
  crypto: "text-warning",
  forex: "text-success",
  commodity: "text-[#a855f7]",
  index: "text-[#06b6d4]",
};

interface WatchlistStepProps {
  interests: AssetType[];
  selected: string[];
  onChange: (symbols: string[]) => void;
}

export function WatchlistStep({ interests, selected, onChange }: WatchlistStepProps) {
  const visibleTypes = interests.length > 0 ? interests : (Object.keys(SUGGESTED) as AssetType[]);

  function toggle(symbol: string) {
    if (selected.includes(symbol)) {
      onChange(selected.filter((s) => s !== symbol));
    } else {
      onChange([...selected, symbol]);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Build your watchlist</h2>
        <p className="mt-2 text-muted">Pick assets to track on your dashboard. Add more any time.</p>
      </div>
      <div className="space-y-5">
        {visibleTypes.map((type) => {
          const assets = SUGGESTED[type];
          if (!assets?.length) return null;
          return (
            <div key={type}>
              <p className={cn("mb-2 text-xs font-semibold uppercase tracking-widest", TYPE_COLORS[type])}>
                {TYPE_LABELS[type]}
              </p>
              <div className="flex flex-wrap gap-2">
                {assets.map((asset) => {
                  const isSelected = selected.includes(asset.symbol);
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      onClick={() => toggle(asset.symbol)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-all duration-150",
                        isSelected
                          ? "border-accent bg-accent-muted text-accent"
                          : "border-border bg-card text-foreground hover:border-border-hover hover:bg-card-hover",
                      )}
                    >
                      <span className="font-mono text-xs">{asset.symbol}</span>
                      <span className="text-muted">{asset.name}</span>
                      {isSelected ? (
                        <X className="h-3 w-3 text-accent" />
                      ) : (
                        <Plus className="h-3 w-3 text-muted" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-sm text-muted">
        {selected.length > 0 ? (
          <span>
            <span className="text-foreground font-medium">{selected.length}</span> asset
            {selected.length !== 1 ? "s" : ""} selected
          </span>
        ) : (
          "No assets selected — you can add them from the dashboard too."
        )}
      </p>
    </div>
  );
}
