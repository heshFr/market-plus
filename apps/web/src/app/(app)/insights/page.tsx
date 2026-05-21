"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useUiMode } from "@/hooks/use-ui-mode";

type Filter = "all" | "up" | "down" | "resolved";

function relativeTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function horizonLabel(h: string | null): string {
  switch (h) {
    case "intraday": return "intraday";
    case "short":    return "5d";
    case "medium":   return "20d";
    case "long":     return "90d";
    default:         return h ?? "—";
  }
}

function DirectionPill({ direction }: { direction: "up" | "down" }) {
  const isUp = direction === "up";
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-numbers text-[10px] font-semibold uppercase tracking-[0.16em]"
      style={{
        background: isUp ? "rgba(78,164,106,0.14)" : "rgba(194,84,80,0.14)",
        color: isUp ? "var(--color-up)" : "var(--color-down)",
      }}
    >
      {isUp ? "↑ Long" : "↓ Short"}
    </span>
  );
}

function ConvictionMeter({ value }: { value: number }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative h-1 w-20 overflow-hidden rounded-full bg-[var(--color-canvas)]">
      <div
        className="h-full"
        style={{
          width: `${v * 100}%`,
          background:
            v >= 0.7
              ? "var(--color-up)"
              : v >= 0.5
                ? "var(--color-neutral)"
                : "var(--color-text-tertiary)",
        }}
      />
    </div>
  );
}

export default function InsightsPage() {
  const { mode } = useUiMode();
  const [filter, setFilter] = useState<Filter>("all");

  const live = trpc.events.topConvictions.useQuery({ limit: 30, minConfidence: 0.4 }, { staleTime: 30_000 });
  const resolved = trpc.insights.recentResolved.useQuery({ filter: "all", limit: 30 });

  const filtered = useMemo(() => {
    const all = live.data ?? [];
    if (filter === "all") return all;
    if (filter === "up") return all.filter((i) => i.direction === "up");
    if (filter === "down") return all.filter((i) => i.direction === "down");
    return [];
  }, [filter, live.data]);

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-10 px-6 py-10 sm:px-8 lg:px-10">
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
          Insights · Today's calls + resolved outcomes
        </p>
        <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
          The reasoning ledger
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-text-secondary)]">
          Every directional call MarketPulse has open right now, ranked by calibrated confidence —
          plus everything we've resolved in the last 30 days. Hits and misses both. No hiding.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-1 text-xs">
          {(
            [
              { id: "all", label: `All · ${(live.data ?? []).length}` },
              { id: "up", label: "Long" },
              { id: "down", label: "Short" },
              { id: "resolved", label: `Resolved · ${(resolved.data ?? []).length}` },
            ] as Array<{ id: Filter; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                filter === t.id
                  ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Link
          href="/track-record"
          className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] underline-offset-4 hover:underline"
        >
          Full track record →
        </Link>
      </div>

      {filter === "resolved" ? (
        <ResolvedColumn rows={resolved.data ?? []} loading={resolved.isLoading} />
      ) : (
        <LiveColumn rows={filtered} loading={live.isLoading} mode={mode} />
      )}
    </div>
  );
}

function LiveColumn({
  rows,
  loading,
  mode,
}: {
  rows: Array<{
    insightId: string;
    symbol: string;
    direction: "up" | "down";
    horizon: string | null;
    rawConfidence: number | null;
    calibratedConfidence: number | null;
    createdAt: Date | string;
    explanationBeginner: string | null;
    explanationExpert: string | null;
    eventId: string | null;
    eventTitle: string | null;
    categories: string[];
  }>;
  loading: boolean;
  mode: "learn" | "expert";
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-12 text-center">
        <p className="font-display text-2xl text-[var(--color-text-primary)]">Nothing open right now.</p>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          The deep reasoner only commits to a direction when it sees enough signal. Check back after the next event.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const conf = r.calibratedConfidence ?? r.rawConfidence ?? 0;
        const explanation = mode === "expert" ? r.explanationExpert ?? r.explanationBeginner : r.explanationBeginner;
        return (
          <article
            key={r.insightId}
            className="group grid grid-cols-[auto_1fr_auto] gap-5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-border-strong)]"
          >
            <div className="flex flex-col items-center gap-2">
              <DirectionPill direction={r.direction} />
              <ConvictionMeter value={conf} />
              <span className="font-mono-numbers text-2xl leading-none text-[var(--color-text-primary)]">
                {(conf * 100).toFixed(0)}
                <span className="text-[10px] text-[var(--color-text-tertiary)]">%</span>
              </span>
              <span className="text-[9px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">
                {r.calibratedConfidence != null ? "calibrated" : "raw"}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <Link
                  href={`/asset/${r.symbol}`}
                  className="font-mono-numbers text-xl font-semibold text-[var(--color-text-primary)] hover:underline"
                >
                  {r.symbol}
                </Link>
                <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                  · {horizonLabel(r.horizon)} · {(r.categories[0] ?? "macro")}
                </span>
              </div>
              <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
                {explanation ?? r.eventTitle ?? "(awaiting deep analysis)"}
              </p>
              {r.eventTitle && r.eventTitle !== explanation ? (
                <p className="mt-2 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  ↳ {r.eventTitle.slice(0, 120)}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col items-end justify-between gap-2 text-right text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              <span>{relativeTime(r.createdAt)}</span>
              {r.eventId ? (
                <Link
                  href={`/event/${r.eventId}`}
                  className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-secondary)] opacity-0 transition-opacity hover:text-[var(--color-text-primary)] group-hover:opacity-100"
                >
                  Read →
                </Link>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function ResolvedColumn({
  rows,
  loading,
}: {
  rows: Array<{
    insightId: string;
    symbol: string;
    predictedDirection: string;
    realizedDirection: string | null;
    hit: boolean | null;
    returnPct: number | null;
    resolvedAt: Date | null;
    eventTitle: string | null;
    category: string | null;
    calibratedConfidence: number | null;
  }>;
  loading: boolean;
}) {
  if (loading) {
    return <div className="skeleton h-64 w-full rounded-2xl" />;
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-12 text-center">
        <p className="font-display text-2xl text-[var(--color-text-primary)]">Nothing resolved yet.</p>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          Outcomes resolve at horizon end (intraday close, T+5d, T+20d, T+90d). The first hits appear within hours.
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
      <table className="w-full text-sm">
        <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
          <tr>
            <th className="px-5 py-3 text-left">Symbol</th>
            <th className="px-5 py-3 text-left">Called</th>
            <th className="px-5 py-3 text-left">Realized</th>
            <th className="px-5 py-3 text-right">Confidence</th>
            <th className="px-5 py-3 text-right">Return</th>
            <th className="px-5 py-3 text-right">Result</th>
            <th className="px-5 py-3 text-right">When</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.insightId} className="border-t border-[var(--color-border-subtle)] transition-colors hover:bg-[var(--color-raised)]">
              <td className="px-5 py-3">
                <Link
                  href={`/asset/${r.symbol}`}
                  className="font-mono-numbers font-semibold text-[var(--color-text-primary)] hover:underline"
                >
                  {r.symbol}
                </Link>
              </td>
              <td className="px-5 py-3 text-[var(--color-text-secondary)]">
                {r.predictedDirection === "up" ? "↑ Long" : r.predictedDirection === "down" ? "↓ Short" : "·"}
              </td>
              <td className="px-5 py-3 text-[var(--color-text-secondary)]">
                {r.realizedDirection === "up" ? "↑" : r.realizedDirection === "down" ? "↓" : "→"}{" "}
                {r.realizedDirection ?? "halted"}
              </td>
              <td className="px-5 py-3 text-right font-mono-numbers text-[var(--color-text-primary)]">
                {r.calibratedConfidence != null ? `${(r.calibratedConfidence * 100).toFixed(0)}%` : "—"}
              </td>
              <td
                className="px-5 py-3 text-right font-mono-numbers"
                style={{ color: r.returnPct == null ? undefined : r.returnPct > 0 ? "var(--color-up)" : r.returnPct < 0 ? "var(--color-down)" : undefined }}
              >
                {r.returnPct != null ? `${r.returnPct > 0 ? "+" : ""}${r.returnPct.toFixed(2)}%` : "—"}
              </td>
              <td className="px-5 py-3 text-right">
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                  style={{
                    background: r.hit === true ? "rgba(78,164,106,0.14)" : r.hit === false ? "rgba(194,84,80,0.14)" : "var(--color-canvas)",
                    color: r.hit === true ? "var(--color-up)" : r.hit === false ? "var(--color-down)" : "var(--color-text-tertiary)",
                  }}
                >
                  {r.hit === true ? "HIT" : r.hit === false ? "MISS" : "—"}
                </span>
              </td>
              <td className="px-5 py-3 text-right text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                {relativeTime(r.resolvedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
