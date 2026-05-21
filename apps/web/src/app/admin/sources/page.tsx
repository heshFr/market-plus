"use client";

import Link from "next/link";
import { trpc } from "@/lib/trpc";

function relativeTime(date: Date | null): string {
  if (!date) return "never";
  const ms = Date.now() - new Date(date).getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function healthDot(events1h: number, lastEventAt: Date | null): { color: string; label: string } {
  if (!lastEventAt) return { color: "bg-red-500", label: "no data" };
  const ageMin = (Date.now() - new Date(lastEventAt).getTime()) / 60_000;
  if (events1h > 0) return { color: "bg-green-500", label: "healthy" };
  if (ageMin < 60) return { color: "bg-yellow-500", label: "slow" };
  if (ageMin < 360) return { color: "bg-orange-500", label: "stale" };
  return { color: "bg-red-500", label: "down" };
}

export default function AdminSourcesPage() {
  const sources = trpc.admin.sources.useQuery();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Admin</p>
          <h1 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">Source Health</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Ingestion adapters and last 24h event counts. Reflects what the prediction engine has been fed.
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/admin/sources" className="font-semibold text-[var(--color-text-primary)]">Sources</Link>
          <Link href="/admin/calibration" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Calibration</Link>
          <Link href="/admin/cost" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Cost</Link>
        </nav>
      </header>

      {sources.isLoading ? (
        <div className="skeleton h-64 w-full rounded-xl" />
      ) : sources.error ? (
        <p className="text-sm text-red-500">Failed to load: {sources.error.message}</p>
      ) : (sources.data ?? []).length === 0 ? (
        <p className="text-sm text-[var(--color-text-tertiary)]">No events ingested yet.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)]">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <tr>
                <th className="px-4 py-3 text-left">Source</th>
                <th className="px-4 py-3 text-right">24h</th>
                <th className="px-4 py-3 text-right">1h</th>
                <th className="px-4 py-3 text-right">Classified</th>
                <th className="px-4 py-3 text-right">Deep</th>
                <th className="px-4 py-3 text-right">Lag (ms)</th>
                <th className="px-4 py-3 text-left">Last seen</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {(sources.data ?? []).map((s) => {
                const h = healthDot(s.events1h, s.lastEventAt);
                return (
                  <tr key={s.source} className="border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
                    <td className="px-4 py-3 font-mono text-[var(--color-text-primary)]">{s.source}</td>
                    <td className="px-4 py-3 text-right font-mono-numbers">{s.events24h}</td>
                    <td className="px-4 py-3 text-right font-mono-numbers">{s.events1h}</td>
                    <td className="px-4 py-3 text-right font-mono-numbers text-[var(--color-text-secondary)]">{s.classified24h}</td>
                    <td className="px-4 py-3 text-right font-mono-numbers text-[var(--color-text-secondary)]">{s.deepAnalyzed24h}</td>
                    <td className="px-4 py-3 text-right font-mono-numbers text-[var(--color-text-tertiary)]">{s.avgLagMs ?? "—"}</td>
                    <td className="px-4 py-3 text-[var(--color-text-tertiary)]">{relativeTime(s.lastEventAt)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${h.color}`} />
                        <span className="text-xs text-[var(--color-text-secondary)]">{h.label}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
