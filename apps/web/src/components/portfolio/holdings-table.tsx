"use client";
import { useState } from "react";
import { ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { AssetChip } from "@/components/shared/asset-chip";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import type { AssetType } from "@marketpulse/shared";

export interface Holding {
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  shares: number;
  avgCost: number;
  currentPrice: number;
}

function deriveHolding(h: Holding) {
  const marketValue = h.shares * h.currentPrice;
  const costBasis = h.shares * h.avgCost;
  const totalPnl = marketValue - costBasis;
  const totalPnlPct = costBasis > 0 ? (totalPnl / costBasis) * 100 : 0;
  const dayChangePct = (Math.random() * 8 - 4);
  const dayChange = marketValue * (dayChangePct / 100);
  return { ...h, marketValue, costBasis, totalPnl, totalPnlPct, dayChange, dayChangePct };
}

export const SAMPLE_HOLDINGS: Holding[] = [
  { id: "h1", symbol: "AAPL",    name: "Apple Inc.",             type: "stock",     shares: 50,   avgCost: 172.40, currentPrice: 213.55 },
  { id: "h2", symbol: "NVDA",    name: "NVIDIA Corp.",           type: "stock",     shares: 30,   avgCost: 485.20, currentPrice: 875.40 },
  { id: "h3", symbol: "BTC-USD", name: "Bitcoin",                type: "crypto",    shares: 0.85, avgCost: 38200,  currentPrice: 64500  },
  { id: "h4", symbol: "TSLA",    name: "Tesla Inc.",             type: "stock",     shares: 40,   avgCost: 255.80, currentPrice: 179.22 },
  { id: "h5", symbol: "ETH-USD", name: "Ethereum",               type: "crypto",    shares: 4.2,  avgCost: 2100,   currentPrice: 3440   },
  { id: "h6", symbol: "GC=F",    name: "Gold Futures",           type: "commodity", shares: 2,    avgCost: 1980,   currentPrice: 2340   },
  { id: "h7", symbol: "MSFT",    name: "Microsoft Corp.",        type: "stock",     shares: 25,   avgCost: 310.00, currentPrice: 415.80 },
  { id: "h8", symbol: "^GSPC",   name: "S&P 500 Index",         type: "index",     shares: 1,    avgCost: 4700,   currentPrice: 5260   },
];

type SortKey = "symbol" | "shares" | "avgCost" | "currentPrice" | "marketValue" | "dayChange" | "totalPnl";
type SortDir = "asc" | "desc";

interface HoldingsTableProps {
  holdings: Holding[];
  onAddHolding: () => void;
}

export function HoldingsTable({ holdings, onAddHolding }: HoldingsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("marketValue");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const derived = holdings.map(deriveHolding);

  const sorted = [...derived].sort((a, b) => {
    let av: number | string = a[sortKey];
    let bv: number | string = b[sortKey];
    if (sortKey === "symbol") {
      av = a.symbol;
      bv = b.symbol;
      return sortDir === "asc"
        ? (av as string).localeCompare(bv as string)
        : (bv as string).localeCompare(av as string);
    }
    return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
  });

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const totalValue = derived.reduce((s, h) => s + h.marketValue, 0);

  return (
    <div className="bg-card border-border rounded-lg border">
      <div className="flex items-center justify-between px-4 py-3">
        <div>
          <span className="text-sm font-medium">Holdings</span>
          <span className="text-muted ml-2 text-xs">{holdings.length} positions</span>
        </div>
        <button
          type="button"
          onClick={onAddHolding}
          className="bg-accent text-background flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-90"
        >
          <span className="text-sm leading-none">+</span>
          Add Holding
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-border border-t">
              {(
                [
                  { key: "symbol",       label: "Asset"        },
                  { key: "shares",       label: "Shares"       },
                  { key: "avgCost",      label: "Avg Cost"     },
                  { key: "currentPrice", label: "Price"        },
                  { key: "marketValue",  label: "Mkt Value"    },
                  { key: "dayChange",    label: "Day Change"   },
                  { key: "totalPnl",     label: "Total P&L"   },
                ] as { key: SortKey; label: string }[]
              ).map(({ key, label }) => (
                <th
                  key={key}
                  className="text-muted cursor-pointer select-none px-3 py-2 text-left font-medium transition-colors hover:text-foreground"
                  onClick={() => handleSort(key)}
                >
                  <span className="flex items-center gap-1">
                    {label}
                    {sortKey === key ? (
                      sortDir === "asc" ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )
                    ) : (
                      <ChevronsUpDown className="h-3 w-3 opacity-30" />
                    )}
                  </span>
                </th>
              ))}
              <th className="text-muted px-3 py-2 text-right font-medium">Alloc</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((h) => {
              const allocation = totalValue > 0 ? (h.marketValue / totalValue) * 100 : 0;
              return (
                <tr
                  key={h.id}
                  className="border-border hover:bg-card-hover border-t transition-colors"
                >
                  <td className="px-3 py-2.5">
                    <div className="flex flex-col gap-0.5">
                      <AssetChip symbol={h.symbol} type={h.type} />
                      <span className="text-muted max-w-[120px] truncate text-[10px]">{h.name}</span>
                    </div>
                  </td>
                  <td className="font-mono-numbers px-3 py-2.5 text-right">{h.shares.toLocaleString()}</td>
                  <td className="font-mono-numbers px-3 py-2.5 text-right">${formatPrice(h.avgCost)}</td>
                  <td className="font-mono-numbers px-3 py-2.5 text-right">${formatPrice(h.currentPrice)}</td>
                  <td className="font-mono-numbers px-3 py-2.5 text-right font-medium">
                    ${formatPrice(h.marketValue)}
                  </td>
                  <td className={cn("font-mono-numbers px-3 py-2.5 text-right", priceChangeColor(h.dayChange))}>
                    <div>{h.dayChange >= 0 ? "+" : ""}${formatPrice(Math.abs(h.dayChange))}</div>
                    <div className="text-[10px] opacity-80">{formatPercent(h.dayChangePct)}</div>
                  </td>
                  <td className={cn("font-mono-numbers px-3 py-2.5 text-right", priceChangeColor(h.totalPnl))}>
                    <div>{h.totalPnl >= 0 ? "+" : ""}${formatPrice(Math.abs(h.totalPnl))}</div>
                    <div className="text-[10px] opacity-80">{formatPercent(h.totalPnlPct)}</div>
                  </td>
                  <td className="font-mono-numbers text-muted px-3 py-2.5 text-right">
                    {allocation.toFixed(1)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
