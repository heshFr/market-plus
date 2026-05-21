"use client";

import { TrendingUp, Bitcoin, DollarSign, Gem, BarChart3, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssetType } from "@marketpulse/shared";

const ASSET_OPTIONS: { type: AssetType; label: string; description: string; Icon: LucideIcon }[] = [
  {
    type: "stock",
    label: "Stocks",
    description: "Equities from US and global exchanges",
    Icon: TrendingUp,
  },
  {
    type: "crypto",
    label: "Crypto",
    description: "Bitcoin, Ethereum, and digital assets",
    Icon: Bitcoin,
  },
  {
    type: "forex",
    label: "Forex",
    description: "Currency pairs from global FX markets",
    Icon: DollarSign,
  },
  {
    type: "commodity",
    label: "Commodities",
    description: "Gold, oil, natural gas, and metals",
    Icon: Gem,
  },
  {
    type: "index",
    label: "Indices",
    description: "S&P 500, NASDAQ, DAX, and more",
    Icon: BarChart3,
  },
];

interface InterestStepProps {
  selected: AssetType[];
  onChange: (selected: AssetType[]) => void;
}

export function InterestStep({ selected, onChange }: InterestStepProps) {
  function toggle(type: AssetType) {
    if (selected.includes(type)) {
      onChange(selected.filter((t) => t !== type));
    } else {
      onChange([...selected, type]);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">What markets interest you?</h2>
        <p className="mt-2 text-muted">Select all asset types you want to follow. You can change this later.</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ASSET_OPTIONS.map(({ type, label, description, Icon }) => {
          const isSelected = selected.includes(type);
          return (
            <button
              key={type}
              type="button"
              onClick={() => toggle(type)}
              className={cn(
                "group flex items-start gap-4 rounded-xl border p-4 text-left transition-all duration-150",
                isSelected
                  ? "border-accent bg-accent-muted shadow-glow-accent"
                  : "border-border bg-card hover:border-border-hover hover:bg-card-hover",
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors",
                  isSelected ? "bg-accent text-white" : "bg-glass text-muted group-hover:text-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className={cn("font-medium", isSelected ? "text-accent" : "text-foreground")}>{label}</p>
                <p className="mt-0.5 text-sm text-muted">{description}</p>
              </div>
            </button>
          );
        })}
      </div>
      {selected.length === 0 && (
        <p className="text-sm text-warning">Select at least one market to continue.</p>
      )}
    </div>
  );
}
