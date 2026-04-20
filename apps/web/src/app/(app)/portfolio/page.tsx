"use client";
import { useState, useMemo } from "react";
import { Wallet } from "lucide-react";
import { HoldingsTable, SAMPLE_HOLDINGS } from "@/components/portfolio/holdings-table";
import { AllocationChart } from "@/components/portfolio/allocation-chart";
import { AddHoldingModal } from "@/components/portfolio/add-holding-modal";
import { PnLDisplay } from "@/components/portfolio/pnl-display";
import { WhatIfSimulator } from "@/components/portfolio/whatif-simulator";
import { PerformanceChart } from "@/components/portfolio/performance-chart";
import type { Holding } from "@/components/portfolio/holdings-table";
import type { AssetType } from "@marketpulse/shared";

const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  stock:     "Stocks",
  crypto:    "Crypto",
  forex:     "Forex",
  commodity: "Commodities",
  index:     "Indices",
};

export default function PortfolioPage() {
  const [holdings, setHoldings] = useState<Holding[]>(SAMPLE_HOLDINGS);
  const [modalOpen, setModalOpen] = useState(false);

  const stats = useMemo(() => {
    const totalValue = holdings.reduce((s, h) => s + h.shares * h.currentPrice, 0);
    const totalCostBasis = holdings.reduce((s, h) => s + h.shares * h.avgCost, 0);
    const totalPnl = totalValue - totalCostBasis;
    const totalPnlPct = totalCostBasis > 0 ? (totalPnl / totalCostBasis) * 100 : 0;
    const dayChange = totalValue * 0.0156;
    const dayChangePct = 1.56;
    return { totalValue, totalCostBasis, totalPnl, totalPnlPct, dayChange, dayChangePct };
  }, [holdings]);

  const allocationSlices = useMemo(() => {
    const byType: Partial<Record<AssetType, number>> = {};
    for (const h of holdings) {
      byType[h.type] = (byType[h.type] ?? 0) + h.shares * h.currentPrice;
    }
    return (Object.entries(byType) as [AssetType, number][])
      .map(([type, value]) => ({ type, label: ASSET_TYPE_LABELS[type], value }))
      .sort((a, b) => b.value - a.value);
  }, [holdings]);

  function handleAddHolding(holding: Omit<Holding, "id">) {
    setHoldings((prev) => [...prev, { ...holding, id: crypto.randomUUID() }]);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Wallet className="text-accent h-5 w-5" />
            <h1 className="text-xl font-semibold tracking-tight">Portfolio</h1>
          </div>
          <p className="text-muted mt-1 text-sm">
            {holdings.length} positions tracked across your portfolio.
          </p>
        </div>
      </div>

      <PnLDisplay
        totalValue={stats.totalValue}
        dayChange={stats.dayChange}
        dayChangePct={stats.dayChangePct}
        totalPnl={stats.totalPnl}
        totalPnlPct={stats.totalPnlPct}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <HoldingsTable holdings={holdings} onAddHolding={() => setModalOpen(true)} />
        </div>

        <div className="space-y-4">
          <AllocationChart slices={allocationSlices} totalValue={stats.totalValue} />
          <PerformanceChart totalValue={stats.totalValue} />
          <WhatIfSimulator holdings={holdings} currentTotalValue={stats.totalValue} />
        </div>
      </div>

      <AddHoldingModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSave={handleAddHolding}
      />
    </div>
  );
}
