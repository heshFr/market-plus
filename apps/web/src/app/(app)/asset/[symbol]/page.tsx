"use client";

import { use } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { useUiMode } from "@/hooks/use-ui-mode";
import { DisclaimerChip } from "@/components/shared/disclaimer-chip";
import { AiBadge } from "@/components/shared/ai-badge";
import { DirectionBadge } from "@/components/shared/direction-badge";
import { WatchlistStar } from "@/components/shared/watchlist-star";
import { AssetChart } from "@/components/asset/asset-chart";
import { TechnicalPanel } from "@/components/asset/technical-panel";

const GLOSSARY: Array<{ term: string; def: string }> = [
  { term: "Direction", def: "Whether we expect the asset to move up, down, or stay unclear in the short term." },
  { term: "Confidence", def: "How sure our model is. High = strong signal, Low = weak signal." },
  { term: "Time horizon", def: "Roughly how soon the move could play out — intraday is hours, long is weeks." },
  { term: "Invalidation", def: "What event or condition would prove our reasoning wrong." },
];

export default function AssetDetailPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol: rawSymbol } = use(params);
  const symbol = rawSymbol.toUpperCase();
  const { mode } = useUiMode();
  const isExpert = mode === "expert";

  const asset = trpc.assets.getBySymbol.useQuery({ symbol });
  const insights = trpc.events.insightsForSymbol.useQuery({ symbol, limit: 5 });
  const events = trpc.events.eventsForSymbol.useQuery({ symbol, limit: 10 });

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-10 px-6 py-10 sm:px-8 lg:px-10">
      <header className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <Link
            href="/dashboard"
            className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]"
          >
            ← Today's events
          </Link>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono-numbers text-sm text-[var(--color-text-tertiary)]">{symbol}</span>
            {asset.data?.type ? (
              <span className="rounded-full border border-[var(--color-border-subtle)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                {asset.data.type}
              </span>
            ) : null}
            {asset.data?.exchange ? (
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                {asset.data.exchange}
              </span>
            ) : null}
          </div>
          <h1 className="font-display text-4xl text-[var(--color-text-primary)] mt-1">
            {asset.data?.name ?? symbol}
          </h1>
          {asset.data?.sector ? (
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{asset.data.sector}</p>
          ) : null}
        </div>
        <WatchlistStar symbol={symbol} size={20} />
      </header>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">30-day price history</p>
          <span className="text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
            Markers indicate AI insight events
          </span>
        </div>
        <AssetChart
          symbol={symbol}
          height={300}
          insightTimestamps={(insights.data ?? [])
            .filter((i) => i.direction === "up" || i.direction === "down" || i.direction === "unclear")
            .map((i) => ({
              when: new Date(i.createdAt),
              direction: (i.direction ?? "unclear") as "up" | "down" | "unclear",
            }))}
        />
      </section>

      {/* TECHNICAL ANALYSIS — RSI, MACD, Bollinger, Stochastic, VWAP, pivots, S/R */}
      <section className="space-y-3">
        <header className="flex items-baseline justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Technical analysis · computed from 90-day bars
            </p>
            <h2 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">
              The chartist's stack
            </h2>
          </div>
        </header>
        <TechnicalPanel symbol={symbol} />
      </section>

      <div className={`grid gap-8 ${isExpert ? "md:grid-cols-1" : "md:grid-cols-[2fr_1fr]"}`}>
        <section>
          <h2 className="font-display text-2xl text-[var(--color-text-primary)] mb-4">Recent insights</h2>
          {insights.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-24 w-full rounded-lg" />
              ))}
            </div>
          ) : (insights.data ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--color-border-subtle)] p-6 text-sm text-[var(--color-text-tertiary)]">
              No AI insights yet for {symbol}. They're generated when relevant world events occur.
            </p>
          ) : (
            <ol className="relative ml-3 space-y-4 border-l border-[var(--color-border-subtle)] pl-5">
              {(insights.data ?? []).map((ins) => {
                const explanation = isExpert
                  ? ins.explanationExpert ?? ins.explanationBeginner
                  : ins.explanationBeginner ?? ins.explanationExpert;
                return (
                  <li key={ins.id} className="relative">
                    <span
                      className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full"
                      style={{
                        backgroundColor:
                          ins.direction === "up"
                            ? "var(--color-up)"
                            : ins.direction === "down"
                            ? "var(--color-down)"
                            : "var(--color-neutral)",
                      }}
                    />
                    <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <DirectionBadge
                            direction={ins.direction as "up" | "down" | "unclear"}
                            confidence={ins.confidenceLevel as "high" | "medium" | "low"}
                            expert={isExpert}
                            score={ins.confidenceScore}
                          />
                          <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                            {ins.timeHorizon}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <AiBadge model={ins.modelUsed} />
                          <DisclaimerChip />
                        </div>
                      </div>
                      {ins.event ? (
                        <p className="mt-2 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                          From event:{" "}
                          <Link href={`/event/${ins.event.id}`} className="underline hover:text-[var(--color-text-secondary)]">
                            {ins.event.title.slice(0, 80)}
                          </Link>
                        </p>
                      ) : null}
                      {explanation ? (
                        <p className={`mt-2 leading-relaxed text-[var(--color-text-secondary)] ${isExpert ? "text-sm" : "text-base"}`}>
                          {explanation}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-10 mb-4">
            Events touching {symbol}
          </h2>
          {events.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-12 w-full rounded" />
              ))}
            </div>
          ) : (events.data ?? []).length === 0 ? (
            <p className="text-sm text-[var(--color-text-tertiary)]">No recent events linked.</p>
          ) : (
            <ul className="space-y-2">
              {(events.data ?? []).map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-baseline justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-2"
                >
                  <Link
                    href={`/event/${ev.id}`}
                    className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  >
                    {ev.title}
                  </Link>
                  <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                    {ev.source}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {!isExpert ? (
          <aside className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 h-fit sticky top-20">
            <h3 className="font-display text-sm uppercase tracking-wider text-[var(--color-text-tertiary)]">
              Glossary
            </h3>
            <dl className="mt-3 space-y-3 text-sm">
              {GLOSSARY.map((g) => (
                <div key={g.term}>
                  <dt className="font-medium text-[var(--color-text-primary)]">{g.term}</dt>
                  <dd className="text-[var(--color-text-secondary)] text-xs leading-relaxed">{g.def}</dd>
                </div>
              ))}
            </dl>
          </aside>
        ) : (
          <aside className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
            <h3 className="font-display text-sm uppercase tracking-wider text-[var(--color-text-tertiary)]">
              Indicators
            </h3>
            <p className="mt-3 text-xs text-[var(--color-text-tertiary)]">
              RSI · MACD · Volume · Sentiment heatmap arriving when realtime worker is online for {symbol}.
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}
