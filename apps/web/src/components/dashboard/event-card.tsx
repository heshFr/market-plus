"use client";

import Link from "next/link";
import { DisclaimerChip } from "@/components/shared/disclaimer-chip";
import { AiBadge } from "@/components/shared/ai-badge";
import { DirectionBadge } from "@/components/shared/direction-badge";
import { WatchlistStar } from "@/components/shared/watchlist-star";
import { OpenInBroker } from "@/components/broker/open-in-broker";
import type { UiMode } from "@/hooks/use-ui-mode";

type Insight = {
  id: string;
  symbol: string;
  direction: string | null;
  timeHorizon: string | null;
  confidenceLevel: string | null;
  confidenceScore: number | null;
  explanationBeginner: string | null;
  explanationExpert: string | null;
  invalidationConditions: string | null;
  historicalPrecedent: string | null;
  modelUsed: string | null;
};

type EventWithInsights = {
  id: string;
  title: string;
  summary: string | null;
  url: string | null;
  source: string;
  categories: string[];
  regions: string[];
  severity: string | null;
  occurredAt: Date | string;
  insights: Insight[];
};

function relativeTime(when: Date | string): string {
  const d = typeof when === "string" ? new Date(when) : when;
  const diffMs = Date.now() - d.getTime();
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function EventCard({ event, mode, index, hero = false }: { event: EventWithInsights; mode: UiMode; index: number; hero?: boolean }) {
  const top = event.insights[0];
  const isExpert = mode === "expert";
  const explanation = top
    ? isExpert
      ? top.explanationExpert ?? top.explanationBeginner
      : top.explanationBeginner ?? top.explanationExpert
    : null;
  const otherSymbols = event.insights.slice(1, 5).map((i) => i.symbol);

  const accent = top?.direction === "up"
    ? "var(--color-up)"
    : top?.direction === "down"
    ? "var(--color-down)"
    : "var(--color-neutral)";

  return (
    <article
      className={`stagger-rise group relative overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] transition-all hover:border-[var(--color-border-strong)] ${hero ? "p-7" : "p-5"}`}
      style={{ animationDelay: `${index * 80}ms` }}
    >
      {/* Side accent bar tied to direction */}
      <span aria-hidden className="absolute left-0 top-0 bottom-0 w-1" style={{ background: accent, opacity: 0.6 }} />

      <header className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--color-text-tertiary)]">
        <span>{event.source}</span>
        <span aria-hidden>·</span>
        <span>{relativeTime(event.occurredAt)}</span>
        {event.categories.slice(0, 2).map((cat) => (
          <span key={cat} className="rounded-full border border-[var(--color-border-subtle)] px-2 py-0.5">
            {cat}
          </span>
        ))}
        {event.severity === "high" || event.severity === "critical" ? (
          <span className="ml-auto rounded-full border border-[var(--color-down)]/40 bg-[var(--color-down)]/10 px-2 py-0.5 text-[var(--color-down)]">
            High impact
          </span>
        ) : null}
      </header>

      <Link href={`/event/${event.id}`} className="mt-3 block">
        <h2 className={`font-display leading-snug text-[var(--color-text-primary)] group-hover:underline decoration-[var(--color-text-tertiary)] underline-offset-4 ${hero ? "text-3xl" : "text-2xl"}`}>
          {event.title}
        </h2>
      </Link>

      {top ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            href={`/asset/${top.symbol}`}
            className="rounded-md border border-[var(--color-border-strong)] bg-[var(--color-raised)] px-2.5 py-1 font-mono-numbers text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]"
          >
            {top.symbol}
          </Link>
          <DirectionBadge
            direction={top.direction as "up" | "down" | "unclear"}
            confidence={top.confidenceLevel as "high" | "medium" | "low"}
            expert={isExpert}
            score={top.confidenceScore}
          />
          <WatchlistStar symbol={top.symbol} />
          <OpenInBroker symbol={top.symbol} />
          {otherSymbols.length > 0 ? (
            <span className="text-xs text-[var(--color-text-tertiary)]">
              + {otherSymbols.join(" · ")}
            </span>
          ) : null}
        </div>
      ) : null}

      {explanation ? (
        <p
          className={`mt-4 leading-relaxed text-[var(--color-text-secondary)] ${isExpert ? "text-sm" : hero ? "text-lg" : "text-base"}`}
        >
          {explanation}
        </p>
      ) : null}

      {isExpert && top ? (
        <dl className="mt-4 grid grid-cols-1 gap-2 text-xs text-[var(--color-text-tertiary)] sm:grid-cols-2">
          {top.invalidationConditions ? (
            <div>
              <dt className="uppercase tracking-wider text-[10px] mb-0.5">Invalidation</dt>
              <dd className="text-[var(--color-text-secondary)]">{top.invalidationConditions}</dd>
            </div>
          ) : null}
          {top.historicalPrecedent ? (
            <div>
              <dt className="uppercase tracking-wider text-[10px] mb-0.5">Precedent</dt>
              <dd className="text-[var(--color-text-secondary)]">{top.historicalPrecedent}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-3">
        <div className="flex items-center gap-2">
          {top ? <AiBadge model={top.modelUsed} /> : null}
          <DisclaimerChip />
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/event/${event.id}`}
            className="text-[11px] uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Open event →
          </Link>
          {event.url ? (
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
            >
              Source ↗
            </a>
          ) : null}
        </div>
      </footer>
    </article>
  );
}
