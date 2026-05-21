"use client";

import Link from "next/link";
import { trpc } from "@/lib/trpc";

export default function AdminCalibrationPage() {
  const buckets = trpc.admin.calibration.useQuery();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Admin</p>
          <h1 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">Calibration</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Per-bucket hit rates and the multiplicative correction applied to raw confidence.
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/admin/sources" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Sources</Link>
          <Link href="/admin/calibration" className="font-semibold text-[var(--color-text-primary)]">Calibration</Link>
          <Link href="/admin/cost" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Cost</Link>
        </nav>
      </header>

      {buckets.isLoading ? (
        <div className="skeleton h-64 w-full rounded-xl" />
      ) : buckets.error ? (
        <p className="text-sm text-red-500">Failed to load: {buckets.error.message}</p>
      ) : (buckets.data ?? []).length === 0 ? (
        <p className="text-sm text-[var(--color-text-tertiary)]">
          No buckets recorded yet. Calibration starts populating once outcomes resolve (see /admin/sources for ingestion health).
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)]">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <tr>
                <th className="px-4 py-3 text-left">Bucket</th>
                <th className="px-4 py-3 text-right">Resolved</th>
                <th className="px-4 py-3 text-right">Hits</th>
                <th className="px-4 py-3 text-right">Hit rate</th>
                <th className="px-4 py-3 text-right">Brier</th>
                <th className="px-4 py-3 text-right">Correction</th>
              </tr>
            </thead>
            <tbody>
              {(buckets.data ?? []).map((b) => (
                <tr key={b.bucketKey} className="border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
                  <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-primary)]">{b.bucketKey}</td>
                  <td className="px-4 py-3 text-right font-mono-numbers">{b.nResolved}</td>
                  <td className="px-4 py-3 text-right font-mono-numbers">{b.nHits}</td>
                  <td className="px-4 py-3 text-right font-mono-numbers">{(b.hitRate * 100).toFixed(1)}%</td>
                  <td className="px-4 py-3 text-right font-mono-numbers text-[var(--color-text-tertiary)]">
                    {b.brierScore !== null ? b.brierScore.toFixed(3) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-numbers text-[var(--color-text-secondary)]">
                    ×{b.confidenceCorrection.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
