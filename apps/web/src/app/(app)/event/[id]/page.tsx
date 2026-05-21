"use client";

import { use } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { useUiMode } from "@/hooks/use-ui-mode";
import { DisclaimerChip } from "@/components/shared/disclaimer-chip";
import { AiBadge } from "@/components/shared/ai-badge";
import { DirectionBadge } from "@/components/shared/direction-badge";

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { mode } = useUiMode();
  const event = trpc.events.byId.useQuery({ id }, { staleTime: 60_000 });

  if (event.isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-12">
        <div className="skeleton h-8 w-32 mb-6 rounded" />
        <div className="skeleton h-12 w-full mb-3 rounded" />
        <div className="skeleton h-4 w-2/3 mb-8 rounded" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton h-32 w-full mb-3 rounded" />
        ))}
      </div>
    );
  }
  if (!event.data) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 text-center">
        <p className="font-display text-2xl">Event not found</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const e = event.data;
  const isExpert = mode === "expert";
  const occurredAt = new Date(e.occurredAt);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <Link
          href="/dashboard"
          className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]"
        >
          ← Back to trending
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
          <span className="font-mono-numbers">{e.source}</span>
          <span>·</span>
          <time className="font-mono-numbers">{occurredAt.toLocaleString()}</time>
          {e.categories.map((c) => (
            <span key={c} className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-0.5">
              {c}
            </span>
          ))}
        </div>
        <h1 className="mt-3 font-display text-4xl leading-[1.05] tracking-[-0.02em] text-[var(--color-text-primary)] sm:text-5xl">
          {e.title}
        </h1>
        {e.summary ? (
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[var(--color-text-secondary)]">{e.summary}</p>
        ) : null}
        {e.url ? (
          <a
            href={e.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-magnetic mt-4 inline-flex rounded-md border border-[var(--color-border-strong)] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Read original source →
          </a>
        ) : null}
      </header>

      <section>
        <h2 className="font-display text-2xl text-[var(--color-text-primary)] mb-4">
          Assets we're watching ({e.insights.length})
        </h2>
        {e.insights.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center">
            <p className="text-sm text-[var(--color-text-tertiary)]">
              No AI insights generated yet for this event. They appear within seconds of classification.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {e.insights.map((ins) => {
              const explanation = isExpert
                ? ins.explanationExpert ?? ins.explanationBeginner
                : ins.explanationBeginner ?? ins.explanationExpert;
              return (
                <li
                  key={ins.id}
                  className="glass-card gradient-border rounded-xl p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/asset/${ins.symbol}`}
                        className="rounded-md border border-[var(--color-border-strong)] bg-[var(--color-raised)] px-2.5 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]"
                      >
                        {ins.symbol}
                      </Link>
                      <DirectionBadge
                        direction={ins.direction as "up" | "down" | "unclear"}
                        confidence={ins.confidenceLevel as "high" | "medium" | "low"}
                        expert={isExpert}
                        score={ins.confidenceScore}
                      />
                      <span className="text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                        {ins.timeHorizon}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AiBadge model={ins.modelUsed} />
                      <DisclaimerChip />
                    </div>
                  </div>
                  {explanation ? (
                    <p className={`mt-3 leading-relaxed text-[var(--color-text-secondary)] ${isExpert ? "text-sm" : "text-base"}`}>
                      {explanation}
                    </p>
                  ) : null}
                  {isExpert ? (
                    <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-[var(--color-text-tertiary)] sm:grid-cols-2">
                      {ins.invalidationConditions ? (
                        <div>
                          <dt className="uppercase tracking-wider text-[10px] mb-0.5">Invalidation</dt>
                          <dd className="text-[var(--color-text-secondary)]">{ins.invalidationConditions}</dd>
                        </div>
                      ) : null}
                      {ins.historicalPrecedent ? (
                        <div>
                          <dt className="uppercase tracking-wider text-[10px] mb-0.5">Precedent</dt>
                          <dd className="text-[var(--color-text-secondary)]">{ins.historicalPrecedent}</dd>
                        </div>
                      ) : null}
                    </dl>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <h3 className="font-display text-lg text-[var(--color-text-primary)]">What the community thinks</h3>
        <p className="mt-1 text-sm text-[var(--color-text-tertiary)]">
          Comments and community reactions launching post-v1.
        </p>
      </section>

      <footer className="border-t border-[var(--color-border-subtle)] pt-4 text-[11px] text-[var(--color-text-tertiary)]">
        <p>
          Detected by MarketPulse at {new Date(e.detectedAt).toLocaleString()}. AI insights are generated by language
          models and may contain errors. <Link href="/methodology" className="underline hover:text-[var(--color-text-secondary)]">How we work →</Link>
        </p>
      </footer>
    </div>
  );
}
