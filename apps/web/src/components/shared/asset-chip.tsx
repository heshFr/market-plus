"use client";
import { cn } from "@/lib/utils";
import type { AssetType } from "@marketpulse/shared";

interface AssetChipProps {
  symbol: string;
  type?: AssetType;
  onClick?: () => void;
  className?: string;
}

const typeColors: Record<AssetType, string> = {
  stock: "bg-accent-muted text-accent",
  crypto: "bg-warning-muted text-warning",
  forex: "bg-success-muted text-success",
  commodity: "bg-[#a855f720] text-[#a855f7]",
  index: "bg-[#06b6d420] text-[#06b6d4]",
};

export function AssetChip({ symbol, type = "stock", onClick, className }: AssetChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "font-mono-numbers inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity hover:opacity-80",
        typeColors[type],
        className,
      )}
    >
      {symbol}
    </button>
  );
}
