"use client";

import Link from "next/link";
import { useState } from "react";
import { trpc } from "@/lib/trpc";

function relativeTime(date: Date | string | null | undefined): string {
  if (!date) return "never";
  const ms = Date.now() - new Date(date).getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function AdminFlagsPage() {
  const utils = trpc.useUtils();
  const flags = trpc.flags.list.useQuery();
  const setFlag = trpc.flags.set.useMutation({
    onSuccess: () => utils.flags.list.invalidate(),
  });
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function toggle(key: string, enabled: boolean) {
    setBusyKey(key);
    try {
      await setFlag.mutateAsync({ key, enabled });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10 sm:px-8 lg:px-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Admin</p>
          <h1 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">Feature Flags</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Runtime kill switches. Toggling here invalidates the 30-second Redis cache immediately.
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/admin/sources" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Sources</Link>
          <Link href="/admin/calibration" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Calibration</Link>
          <Link href="/admin/cost" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Cost</Link>
          <Link href="/admin/flags" className="font-semibold text-[var(--color-text-primary)]">Flags</Link>
        </nav>
      </header>

      {flags.isLoading ? (
        <div className="skeleton h-48 w-full rounded-xl" />
      ) : flags.error ? (
        <p className="text-sm text-red-500">
          Failed to load: {flags.error.message}. Make sure your user id is in the <code>ADMIN_USER_IDS</code> env var.
        </p>
      ) : (flags.data ?? []).length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-tertiary)]">
          No flags in the database yet. Run the <code>0003_feature_flags</code> migration to seed the defaults from spec §9C.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <tr>
                <th className="px-4 py-3 text-left">Key</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Updated</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {(flags.data ?? []).map((f) => {
                const busy = busyKey === f.key;
                return (
                  <tr key={f.key} className="border-t border-[var(--color-border-subtle)]">
                    <td className="px-4 py-3 align-top font-mono text-[var(--color-text-primary)]">{f.key}</td>
                    <td className="max-w-md px-4 py-3 align-top text-[var(--color-text-secondary)]">
                      {f.description ?? <span className="text-[var(--color-text-tertiary)]">—</span>}
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--color-text-tertiary)]">
                      {relativeTime(f.updatedAt)}
                      {f.updatedBy ? <span className="block text-[10px]">by {f.updatedBy}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggle(f.key, !f.enabled)}
                        className={`rounded-md border px-3 py-1.5 text-xs uppercase tracking-wider transition-colors disabled:opacity-60 ${
                          f.enabled
                            ? "border-[var(--color-up)] bg-[rgba(78,164,106,0.12)] text-[var(--color-up)]"
                            : "border-[var(--color-border-strong)] bg-[var(--color-canvas)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        {busy ? "…" : f.enabled ? "On" : "Off"}
                      </button>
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
