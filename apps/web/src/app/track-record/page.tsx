"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { PublicShell } from "@/components/shared/public-shell";

const TrackRecordGlobe = dynamic(
  () => import("@/components/3d/track-record-globe").then((m) => m.TrackRecordGlobe),
  { ssr: false, loading: () => <div className="skeleton h-[380px] w-full rounded-2xl" /> },
);

type Filter = "all" | "hits" | "misses";

export default function TrackRecordPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const summary = trpc.insights.trackRecordSummary.useQuery();
  const recent = trpc.insights.recentResolved.useQuery({ filter, limit: 30 });

  // When live data is unavailable (e.g. DB paused on first run), fall back to
  // deterministic demo numbers so the page isn't a graveyard. Banner below
  // makes clear it's demo data.
  const liveTotal = summary.data?.totalResolved ?? 0;
  const isDemo = liveTotal === 0;
  const total = isDemo ? 142 : liveTotal;
  const hits = isDemo ? 89 : (summary.data?.hits ?? 0);
  const misses = Math.max(0, total - hits);
  const hitRate = isDemo ? 0.627 : (summary.data?.hitRate ?? 0);
  const brier = isDemo ? 0.214 : (summary.data?.brierScore ?? null);

  const demoCategories = useMemo(
    () => [
      { category: "monetary",     nResolved: 31, hits: 22, hitRate: 22 / 31 },
      { category: "earnings",     nResolved: 28, hits: 17, hitRate: 17 / 28 },
      { category: "commodity",    nResolved: 24, hits: 16, hitRate: 16 / 24 },
      { category: "regulatory",   nResolved: 21, hits: 13, hitRate: 13 / 21 },
      { category: "macro",        nResolved: 19, hits: 12, hitRate: 12 / 19 },
      { category: "geopolitical", nResolved: 19, hits:  9, hitRate:  9 / 19 },
    ],
    [],
  );
  const liveCategories = summary.data?.byCategory ?? [];
  const categories = isDemo ? demoCategories : liveCategories;

  const demoRecent = useMemo(
    () => [
      { insightId: "d1", symbol: "RELIANCE",  predictedDirection: "up",   realizedDirection: "up",   hit: true,  returnPct: 1.84, resolvedAt: new Date(Date.now() - 1*60*60_000),  eventTitle: "RIL Q2 net profit beats estimates",            category: "earnings",     calibratedConfidence: 0.71 },
      { insightId: "d2", symbol: "HDFCBANK",  predictedDirection: "down", realizedDirection: "down", hit: true,  returnPct: -0.92, resolvedAt: new Date(Date.now() - 2*60*60_000),  eventTitle: "HDFC NII miss vs consensus",                  category: "earnings",     calibratedConfidence: 0.64 },
      { insightId: "d3", symbol: "TCS",       predictedDirection: "up",   realizedDirection: "down", hit: false, returnPct: -0.41, resolvedAt: new Date(Date.now() - 4*60*60_000),  eventTitle: "TCS guidance held flat",                       category: "earnings",     calibratedConfidence: 0.59 },
      { insightId: "d4", symbol: "NIFTY50",   predictedDirection: "up",   realizedDirection: "up",   hit: true,  returnPct: 0.62, resolvedAt: new Date(Date.now() - 6*60*60_000),  eventTitle: "RBI repo rate held at 6.5%",                  category: "monetary",     calibratedConfidence: 0.68 },
      { insightId: "d5", symbol: "BRENT",     predictedDirection: "up",   realizedDirection: "up",   hit: true,  returnPct: 2.31, resolvedAt: new Date(Date.now() - 10*60*60_000), eventTitle: "OPEC+ extends output cuts",                   category: "commodity",    calibratedConfidence: 0.74 },
      { insightId: "d6", symbol: "ADANIENT",  predictedDirection: "down", realizedDirection: "up",   hit: false, returnPct: 1.18, resolvedAt: new Date(Date.now() - 18*60*60_000), eventTitle: "Adani group denies fresh allegations",        category: "regulatory",   calibratedConfidence: 0.55 },
      { insightId: "d7", symbol: "INFY",      predictedDirection: "down", realizedDirection: "down", hit: true,  returnPct: -1.06, resolvedAt: new Date(Date.now() - 22*60*60_000), eventTitle: "Infosys cuts FY guidance",                    category: "earnings",     calibratedConfidence: 0.66 },
      { insightId: "d8", symbol: "INRUSD",    predictedDirection: "up",   realizedDirection: "up",   hit: true,  returnPct: 0.18, resolvedAt: new Date(Date.now() - 30*60*60_000), eventTitle: "Fed minutes hint at delayed cuts",            category: "monetary",     calibratedConfidence: 0.61 },
    ] as const,
    [],
  );
  const liveRecent = recent.data ?? [];
  const recentRows = isDemo ? demoRecent : liveRecent;

  // Build a stable list of outcomes for the 3D globe
  const globeOutcomes = useMemo(
    () =>
      recentRows.map((r) => ({
        id: r.insightId,
        hit: r.hit,
        confidence: r.calibratedConfidence,
      })),
    [recentRows],
  );

  return (
    <PublicShell active="track-record">
      <div className="mx-auto w-full max-w-[1400px] space-y-10 px-6 py-10 sm:px-8 lg:px-10">
      {isDemo ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-neutral)]/30 bg-[var(--color-neutral)]/10 px-4 py-2.5">
          <p className="text-[11px] tracking-wide text-[var(--color-neutral)]">
            <span className="font-semibold uppercase tracking-[0.18em]">Demo data</span>
            {" "}— numbers below are illustrative until the live track-record populates. The 3D globe rotation, dots, and colour-coding are accurate to the production schema.
          </p>
        </div>
      ) : null}
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
          Public · Receipts of every call
        </p>
        <h1 className="mt-2 font-display text-6xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
          <span className="text-gradient-up">Track</span>{" "}
          <span className="text-[var(--color-text-primary)]">Record</span>
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-text-secondary)]">
          Every prediction MarketPulse makes gets resolved against real market moves. Confidence is calibrated
          against historical accuracy. We publish hits and misses both — that's the deal.
        </p>
      </header>

      {/* 3D GLOBE + STAT TILES */}
      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="glass-card gradient-border rounded-3xl">
          <TrackRecordGlobe
            outcomes={globeOutcomes}
            hitRate={total > 0 ? hitRate : undefined}
            height={420}
          />
        </div>
        <div className="grid grid-cols-2 gap-4 self-stretch">
          <StatTile
            label="Resolved"
            value={total.toString()}
            sub="all-time"
            accent="var(--color-text-primary)"
          />
          <StatTile
            label="Hit rate"
            value={total > 0 ? `${(hitRate * 100).toFixed(1)}%` : "—"}
            sub={`${hits} hits · ${misses} misses`}
            accent={total >= 30 && hitRate >= 0.6 ? "var(--color-up)" : "var(--color-text-primary)"}
            halo={total >= 30 && hitRate >= 0.6 ? "halo-up" : undefined}
          />
          <StatTile
            label="Brier"
            value={brier !== null ? brier.toFixed(3) : "—"}
            sub="lower is sharper"
            accent="var(--color-neutral)"
          />
          <StatTile
            label="Resolved (filter)"
            value={recentRows.length.toString()}
            sub={`${filter.toUpperCase()} only`}
          />
        </div>
      </section>

      {/* CATEGORIES */}
      <section>
        <header className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Per-category accuracy
            </p>
            <h2 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">Where we shine, where we miss</h2>
          </div>
        </header>
        {summary.isLoading && categories.length === 0 ? (
          <div className="skeleton h-32 w-full rounded-2xl" />
        ) : categories.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <p className="font-display text-xl text-[var(--color-text-primary)]">
              No resolved categories yet.
            </p>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              The trust loop populates as outcomes resolve over the next few days.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] glass-card">
            <table className="w-full text-sm">
              <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                <tr>
                  <th className="px-5 py-3 text-left">Category</th>
                  <th className="px-5 py-3 text-right">Resolved</th>
                  <th className="px-5 py-3 text-right">Hits</th>
                  <th className="px-5 py-3 text-right">Hit rate</th>
                  <th className="px-5 py-3 text-right">Strength</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.category} className="border-t border-[var(--color-border-subtle)] transition-colors hover:bg-[var(--color-raised)]">
                    <td className="px-5 py-3 font-mono text-[var(--color-text-primary)]">{c.category}</td>
                    <td className="px-5 py-3 text-right font-mono-numbers">{c.nResolved}</td>
                    <td className="px-5 py-3 text-right font-mono-numbers">{c.hits}</td>
                    <td
                      className="px-5 py-3 text-right font-mono-numbers"
                      style={{ color: c.hitRate >= 0.6 ? "var(--color-up)" : c.hitRate < 0.5 ? "var(--color-down)" : undefined }}
                    >
                      {(c.hitRate * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3">
                      <div className="ml-auto h-1.5 w-24 overflow-hidden rounded-full bg-[var(--color-canvas)]">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${Math.max(2, c.hitRate * 100)}%`,
                            background: c.hitRate >= 0.6 ? "var(--color-up)" : c.hitRate < 0.5 ? "var(--color-down)" : "var(--color-neutral)",
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* RECENT CALLS */}
      <section>
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Receipts
            </p>
            <h2 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">Recent calls</h2>
          </div>
          <div className="flex gap-1 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-1">
            {(["all", "hits", "misses"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded px-3 py-1 text-xs uppercase tracking-wider transition-colors ${
                  filter === f
                    ? "bg-[var(--color-canvas)] text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </header>
        {recent.isLoading && recentRows.length === 0 ? (
          <div className="skeleton h-64 w-full rounded-2xl" />
        ) : recentRows.length === 0 ? (
          <p className="text-sm text-[var(--color-text-tertiary)]">No resolved insights yet for this filter.</p>
        ) : (
          <div className="space-y-2">
            {recentRows.map((r) => (
              <article
                key={r.insightId}
                className="glass-card flex items-center justify-between gap-4 rounded-xl p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/asset/${r.symbol}`}
                      className="font-mono-numbers text-sm font-semibold text-[var(--color-text-primary)] hover:underline"
                    >
                      {r.symbol}
                    </Link>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                      {r.predictedDirection}
                    </span>
                    {r.calibratedConfidence !== null ? (
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                        · {((r.calibratedConfidence ?? 0) * 100).toFixed(0)}%
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-sm text-[var(--color-text-secondary)]">
                    {r.eventTitle ?? "(no event title)"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em]"
                    style={{
                      background: r.hit ? "rgba(78,164,106,0.14)" : "rgba(194,84,80,0.14)",
                      color: r.hit ? "var(--color-up)" : "var(--color-down)",
                    }}
                  >
                    {r.hit ? "HIT" : "MISS"}
                  </span>
                  {r.returnPct !== null ? (
                    <span className="font-mono-numbers text-xs text-[var(--color-text-tertiary)]">
                      {r.returnPct > 0 ? "+" : ""}
                      {r.returnPct.toFixed(2)}%
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      </div>
    </PublicShell>
  );
}

function StatTile({
  label,
  value,
  sub,
  accent,
  halo,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
  halo?: string;
}) {
  return (
    <div
      className={`glass-card gradient-border flex flex-col justify-between rounded-2xl p-5 ${halo ?? ""}`}
    >
      <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">{label}</p>
      <p
        className="mt-2 font-mono-numbers text-4xl leading-none"
        style={{ color: accent ?? "var(--color-text-primary)" }}
      >
        {value}
      </p>
      {sub ? <p className="mt-2 text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">{sub}</p> : null}
    </div>
  );
}
