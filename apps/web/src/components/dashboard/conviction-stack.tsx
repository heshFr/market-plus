"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useUiMode } from "@/hooks/use-ui-mode";

interface Conviction {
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
  horizonEndsAt: Date | string | null;
  hit: boolean | null;
  resolvedAt: Date | string | null;
}

function relativeTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function horizonLabel(h: string | null): string {
  switch (h) {
    case "intraday": return "intraday";
    case "short":    return "5 days";
    case "medium":   return "20 days";
    case "long":     return "90 days";
    default:         return h ?? "—";
  }
}

function ConfidenceBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(1, value));
  // Three-segment confidence rendering — visual emphasis on high conviction
  const segments = 12;
  const filled = Math.round(v * segments);
  return (
    <div className="flex items-center gap-[3px]" aria-label={`Confidence ${(v * 100).toFixed(0)}%`}>
      {Array.from({ length: segments }, (_, i) => {
        const isOn = i < filled;
        const tier = i / segments;
        const color = isOn
          ? tier < 0.4
            ? "var(--color-text-tertiary)"
            : tier < 0.7
              ? "var(--color-neutral)"
              : "var(--color-up)"
          : "var(--color-border-subtle)";
        return (
          <span
            key={i}
            className="block h-2 w-1.5 rounded-[1px] transition-colors"
            style={{ background: color }}
          />
        );
      })}
    </div>
  );
}

function DirectionGlyph({ direction }: { direction: "up" | "down" }) {
  return direction === "up" ? (
    <span
      className="inline-flex h-7 w-7 items-center justify-center rounded-full font-mono-numbers text-base"
      style={{ background: "rgba(78,164,106,0.14)", color: "var(--color-up)" }}
    >
      ↑
    </span>
  ) : (
    <span
      className="inline-flex h-7 w-7 items-center justify-center rounded-full font-mono-numbers text-base"
      style={{ background: "rgba(194,84,80,0.14)", color: "var(--color-down)" }}
    >
      ↓
    </span>
  );
}

function ConvictionRow({ c, idx }: { c: Conviction; idx: number }) {
  const { mode } = useUiMode();
  const confidence = c.calibratedConfidence ?? c.rawConfidence ?? 0;
  const explanation = mode === "expert" ? c.explanationExpert ?? c.explanationBeginner : c.explanationBeginner;
  const category = c.categories[0] ?? "macro";

  return (
    <article
      className="group relative flex flex-col gap-3 border-b border-[var(--color-border-subtle)] pb-5 pt-5 first:pt-0 last:border-b-0"
      style={{ animationDelay: `${idx * 60}ms` }}
    >
      <div className="grid grid-cols-[auto_1fr_auto] items-start gap-4">
        <DirectionGlyph direction={c.direction} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Link
              href={`/asset/${c.symbol}`}
              className="font-mono-numbers text-lg font-semibold text-[var(--color-text-primary)] hover:underline"
            >
              {c.symbol}
            </Link>
            <span className="font-display text-sm italic text-[var(--color-text-secondary)]">
              {c.direction === "up" ? "expected to rise" : "expected to fall"}
            </span>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              · {horizonLabel(c.horizon)} · {category}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {explanation ?? c.eventTitle ?? "(awaiting deep analysis)"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="font-mono-numbers text-2xl leading-none text-[var(--color-text-primary)]">
            {(confidence * 100).toFixed(0)}
            <span className="text-[10px] text-[var(--color-text-tertiary)]">%</span>
          </span>
          <ConfidenceBar value={confidence} />
          <span className="text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
            {c.calibratedConfidence != null ? "calibrated" : "raw"} · {relativeTime(c.createdAt)} ago
          </span>
        </div>
      </div>
      {c.eventTitle && explanation !== c.eventTitle ? (
        <p className="ml-11 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
          ↳ {c.eventTitle.slice(0, 100)}
        </p>
      ) : null}
      {c.eventId ? (
        <Link
          href={`/event/${c.eventId}`}
          className="ml-11 inline-flex w-fit items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)] opacity-0 transition-opacity group-hover:opacity-100"
        >
          Read the reasoning →
        </Link>
      ) : null}
    </article>
  );
}

export function ConvictionStack() {
  const [minConf, setMinConf] = useState(0.55);
  const [today, setToday] = useState<string>("");
  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }),
    );
  }, []);
  const calls = trpc.events.topConvictions.useQuery(
    { limit: 8, minConfidence: minConf },
    { staleTime: 30_000 },
  );

  return (
    <section
      aria-label="Today's directional calls"
      className="glass-card gradient-border rounded-3xl"
    >
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-border-subtle)] px-6 py-5">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
            The brief{today ? ` · ${today}` : ""}
          </p>
          <h2 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">
            Today's calls
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-text-secondary)]">
            Ranked by calibrated confidence — the model's stated probability after a historical-accuracy
            correction. Hover any call for the supporting reasoning. We never hide the misses.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-0.5 text-[10px] uppercase tracking-wider">
          {[
            { label: "All", value: 0 },
            { label: "≥ 55%", value: 0.55 },
            { label: "≥ 70%", value: 0.7 },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setMinConf(opt.value)}
              className={`rounded px-2.5 py-1 transition-colors ${
                minConf === opt.value
                  ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      <div className="px-6 pb-5">
        {calls.isLoading ? (
          <div className="space-y-4 py-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : (calls.data ?? []).length === 0 ? (
          <div className="py-14 text-center">
            <p className="font-display text-xl text-[var(--color-text-primary)]">No high-conviction calls right now.</p>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Try lowering the threshold, or check back when the market settles after the next event.
            </p>
          </div>
        ) : (
          <div>
            {(calls.data ?? []).map((c, i) => (
              <ConvictionRow key={c.insightId} c={c} idx={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
