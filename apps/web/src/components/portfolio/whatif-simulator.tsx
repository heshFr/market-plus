"use client";
import { useState, useMemo } from "react";
import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, priceChangeColor } from "@/lib/format";
import type { Holding } from "./holdings-table";

interface WhatIfSimulatorProps {
  holdings: Holding[];
  currentTotalValue: number;
}

function computeHoldingValue(h: Holding) {
  return h.shares * h.currentPrice;
}

export function WhatIfSimulator({ holdings, currentTotalValue }: WhatIfSimulatorProps) {
  const [selectedSymbol, setSelectedSymbol] = useState<string>(holdings[0]?.symbol ?? "");
  const [changePct, setChangePct] = useState<number>(10);

  const result = useMemo(() => {
    const holding = holdings.find((h) => h.symbol === selectedSymbol);
    if (!holding) return null;

    const originalValue = computeHoldingValue(holding);
    const newPrice = holding.currentPrice * (1 + changePct / 100);
    const newValue = holding.shares * newPrice;
    const holdingDelta = newValue - originalValue;
    const newTotalValue = currentTotalValue + holdingDelta;
    const totalDelta = newTotalValue - currentTotalValue;
    const totalDeltaPct = currentTotalValue > 0 ? (totalDelta / currentTotalValue) * 100 : 0;

    return { holding, originalValue, newPrice, newValue, holdingDelta, newTotalValue, totalDelta, totalDeltaPct };
  }, [selectedSymbol, changePct, holdings, currentTotalValue]);

  const sliderBg = () => {
    const pct = ((changePct - -50) / (100 - -50)) * 100;
    if (changePct > 0) return `linear-gradient(to right, #1e1e2e ${pct}%, #22c55e ${pct}%)`;
    return `linear-gradient(to right, #ef4444 0%, #1e1e2e ${pct}%, #1e1e2e 100%)`;
  };

  return (
    <div className="bg-card border-border rounded-lg border p-4">
      <div className="mb-4 flex items-center gap-2">
        <FlaskConical className="text-accent h-4 w-4" />
        <h3 className="text-sm font-medium">What-If Simulator</h3>
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-muted mb-1.5 block text-xs">Asset</label>
          <select
            value={selectedSymbol}
            onChange={(e) => setSelectedSymbol(e.target.value)}
            className="bg-background border-border w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent"
          >
            {holdings.map((h) => (
              <option key={h.symbol} value={h.symbol}>
                {h.symbol} — {h.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-muted text-xs">Price Change</label>
            <span
              className={cn(
                "font-mono-numbers text-xs font-semibold",
                changePct > 0 ? "text-success" : changePct < 0 ? "text-danger" : "text-muted",
              )}
            >
              {changePct > 0 ? "+" : ""}{changePct}%
            </span>
          </div>
          <input
            type="range"
            min={-50}
            max={100}
            step={1}
            value={changePct}
            onChange={(e) => setChangePct(Number(e.target.value))}
            style={{ background: sliderBg() }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full outline-none"
          />
          <div className="text-muted mt-1 flex justify-between text-[10px]">
            <span>-50%</span>
            <span>0%</span>
            <span>+100%</span>
          </div>
        </div>

        {result && (
          <div className="space-y-2 pt-1">
            <div className="bg-background border-border divide-border divide-y rounded-md border">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-muted text-xs">{result.holding.symbol} new price</span>
                <span className="font-mono-numbers text-xs font-medium">
                  ${formatPrice(result.newPrice)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-muted text-xs">Position impact</span>
                <span className={cn("font-mono-numbers text-xs font-medium", priceChangeColor(result.holdingDelta))}>
                  {result.holdingDelta >= 0 ? "+" : ""}${formatPrice(Math.abs(result.holdingDelta))}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-muted text-xs">New portfolio value</span>
                <span className="font-mono-numbers text-xs font-medium">
                  ${formatPrice(result.newTotalValue)}
                </span>
              </div>
            </div>

            <div
              className={cn(
                "flex items-center justify-between rounded-md px-3 py-2.5",
                result.totalDelta >= 0 ? "bg-success-muted" : "bg-danger-muted",
              )}
            >
              <span className="text-xs font-medium">Net impact</span>
              <div className="text-right">
                <span
                  className={cn(
                    "font-mono-numbers text-sm font-semibold",
                    priceChangeColor(result.totalDelta),
                  )}
                >
                  {result.totalDelta >= 0 ? "+" : ""}${formatPrice(Math.abs(result.totalDelta))}
                </span>
                <span
                  className={cn(
                    "font-mono-numbers ml-1.5 text-xs",
                    priceChangeColor(result.totalDeltaPct),
                  )}
                >
                  ({result.totalDeltaPct >= 0 ? "+" : ""}{result.totalDeltaPct.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
