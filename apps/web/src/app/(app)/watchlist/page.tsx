"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { OpenInBroker } from "@/components/broker/open-in-broker";

export default function WatchlistPage() {
  const watchlist = trpc.watchlists.default.useQuery();
  const utils = trpc.useUtils();
  const toggle = trpc.watchlists.toggleSymbol.useMutation({
    onSuccess: () => utils.watchlists.default.invalidate(),
  });

  const items = watchlist.data?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-10 px-6 py-10 sm:px-8 lg:px-10">
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">Personal · Your universe</p>
        <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
          <span className="text-gradient-up">Watchlist</span>
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-text-secondary)]">
          {items.length} {items.length === 1 ? "asset" : "assets"} you're following. New insights for these symbols
          ping your devices — respecting your daily push cap, quiet hours, and the calibrated confidence floor you set.
        </p>
      </header>

      {watchlist.isLoading ? (
        <div className="skeleton h-48 w-full rounded-2xl" />
      ) : items.length === 0 ? (
        <div className="glass-card gradient-border rounded-2xl p-12 text-center">
          <p className="font-display text-2xl text-[var(--color-text-primary)]">Nothing here yet</p>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Tap the star next to any asset on the dashboard or trending feed.
          </p>
          <Link
            href="/dashboard"
            className="btn-magnetic mt-4 inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-4 py-2 text-xs font-medium uppercase tracking-[0.18em] text-[var(--color-canvas)]"
          >
            Open dashboard →
          </Link>
        </div>
      ) : (
        <div className="glass-card overflow-hidden rounded-2xl">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <tr>
                <th className="px-4 py-3 text-left">Symbol</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Added</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
                  <td className="px-4 py-3">
                    <Link href={`/asset/${it.symbol}`} className="font-mono-numbers text-[var(--color-text-primary)] hover:underline">
                      {it.symbol}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-secondary)]">{it.assetType}</td>
                  <td className="px-4 py-3 text-[var(--color-text-tertiary)]">
                    {new Date(it.addedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <OpenInBroker symbol={it.symbol} />
                      <button
                        type="button"
                        onClick={() => toggle.mutate({ symbol: it.symbol })}
                        disabled={toggle.isPending}
                        title="Remove"
                        className="rounded-md p-2 text-[var(--color-text-tertiary)] hover:bg-[var(--color-canvas)] hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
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
