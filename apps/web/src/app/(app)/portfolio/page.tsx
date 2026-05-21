"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { HoldingsTable } from "@/components/portfolio/holdings-table";
import { AllocationChart } from "@/components/portfolio/allocation-chart";
import { AddHoldingModal } from "@/components/portfolio/add-holding-modal";
import { PnLDisplay } from "@/components/portfolio/pnl-display";
import { WhatIfSimulator } from "@/components/portfolio/whatif-simulator";
import { PerformanceChart } from "@/components/portfolio/performance-chart";
import type { Holding } from "@/components/portfolio/holdings-table";
import type { AssetType } from "@marketpulse/shared";
import { trpc } from "@/lib/trpc";

const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  stock:     "Stocks",
  crypto:    "Crypto",
  forex:     "Forex",
  commodity: "Commodities",
  index:     "Indices",
};

export default function PortfolioPage() {
  const holdingsQuery = trpc.brokers.holdings.useQuery();
  const [manualHoldings, setManualHoldings] = useState<Holding[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const holdings: Holding[] = useMemo(() => {
    const fromBroker = (holdingsQuery.data ?? []).map((h, i): Holding => ({
      id: `${h.broker}:${h.symbol}:${i}`,
      symbol: h.symbol,
      name: h.symbol,
      type: "stock",
      shares: Number(h.quantity) || 0,
      avgCost: h.avgPrice != null ? Number(h.avgPrice) : 0,
      currentPrice: h.currentPrice != null ? Number(h.currentPrice) : 0,
    }));
    return [...fromBroker, ...manualHoldings];
  }, [holdingsQuery.data, manualHoldings]);

  const stats = useMemo(() => {
    const totalValue = holdings.reduce((s, h) => s + h.shares * h.currentPrice, 0);
    const totalCostBasis = holdings.reduce((s, h) => s + h.shares * h.avgCost, 0);
    const totalPnl = totalValue - totalCostBasis;
    const totalPnlPct = totalCostBasis > 0 ? (totalPnl / totalCostBasis) * 100 : 0;
    return { totalValue, totalCostBasis, totalPnl, totalPnlPct, dayChange: 0, dayChangePct: 0 };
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
    setManualHoldings((prev) => [...prev, { ...holding, id: crypto.randomUUID() }]);
  }

  const isLoading = holdingsQuery.isLoading;
  const isEmpty = !isLoading && holdings.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Wallet className="text-accent h-5 w-5" />
            <h1 className="text-xl font-semibold tracking-tight">Portfolio</h1>
          </div>
          <p className="text-muted mt-1 text-sm">
            {isLoading ? "Loading…" : `${holdings.length} positions tracked across your portfolio.`}
          </p>
        </div>
      </div>

      {isEmpty ? (
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-8 text-center">
          <p className="font-display text-lg text-[var(--color-text-primary)]">No holdings yet.</p>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Connect a broker to pull live holdings, or add them manually.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Link
              href="/settings/broker"
              className="rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-canvas)]"
            >
              Connect a broker
            </Link>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-md border border-[var(--color-border-strong)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              Add manually
            </button>
          </div>
        </div>
      ) : (
        <>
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
        </>
      )}

      <AddHoldingModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSave={handleAddHolding}
      />
    </div>
  );
}
