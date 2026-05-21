"use client";

import Link from "next/link";
import { trpc } from "@/lib/trpc";

export default function AdminCostPage() {
  const costs = trpc.admin.costs.useQuery();
  const total14d = (costs.data ?? []).reduce((acc, r) => acc + r.totalCostUsd, 0);
  const insights14d = (costs.data ?? []).reduce((acc, r) => acc + r.nInsights, 0);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Admin</p>
          <h1 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">AI Cost</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Last 14 days of prediction-engine spend (Anthropic + Groq, persisted from prediction_chains).
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/admin/sources" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Sources</Link>
          <Link href="/admin/calibration" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Calibration</Link>
          <Link href="/admin/cost" className="font-semibold text-[var(--color-text-primary)]">Cost</Link>
        </nav>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="glass-card gradient-border rounded-2xl p-4">
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">14d total</p>
          <p className="mt-1 font-mono-numbers text-2xl text-[var(--color-text-primary)]">${total14d.toFixed(2)}</p>
        </div>
        <div className="glass-card gradient-border rounded-2xl p-4">
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">14d insights</p>
          <p className="mt-1 font-mono-numbers text-2xl text-[var(--color-text-primary)]">{insights14d}</p>
        </div>
      </div>

      {costs.isLoading ? (
        <div className="skeleton h-64 w-full rounded-xl" />
      ) : (costs.data ?? []).length === 0 ? (
        <p className="text-sm text-[var(--color-text-tertiary)]">No cost data yet — generate some insights via the prediction engine.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)]">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <tr>
                <th className="px-4 py-3 text-left">Day</th>
                <th className="px-4 py-3 text-right">Insights</th>
                <th className="px-4 py-3 text-right">Cost (USD)</th>
                <th className="px-4 py-3 text-right">Avg latency (ms)</th>
              </tr>
            </thead>
            <tbody>
              {(costs.data ?? []).map((r) => (
                <tr key={r.day} className="border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
                  <td className="px-4 py-3 font-mono-numbers text-[var(--color-text-primary)]">{r.day}</td>
                  <td className="px-4 py-3 text-right font-mono-numbers">{r.nInsights}</td>
                  <td className="px-4 py-3 text-right font-mono-numbers">${r.totalCostUsd.toFixed(4)}</td>
                  <td className="px-4 py-3 text-right font-mono-numbers text-[var(--color-text-tertiary)]">{r.avgLatencyMs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
