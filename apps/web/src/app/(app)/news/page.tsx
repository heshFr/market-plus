"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";

type Sentiment = "all" | "bullish" | "bearish" | "neutral";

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

function sentimentTone(s: string | null | undefined): {
  label: string;
  color: string;
  bg: string;
} {
  if (s === "bullish") return { label: "Bullish", color: "var(--color-up)", bg: "rgba(78,164,106,0.12)" };
  if (s === "bearish") return { label: "Bearish", color: "var(--color-down)", bg: "rgba(194,84,80,0.12)" };
  return { label: "Neutral", color: "var(--color-text-secondary)", bg: "var(--color-canvas)" };
}

export default function NewsPage() {
  const [sentiment, setSentiment] = useState<Sentiment>("all");
  const [source, setSource] = useState<string>("all");

  const feed = trpc.news.feed.useQuery(
    {
      limit: 60,
      sentiment: sentiment === "all" ? undefined : sentiment,
    },
    { staleTime: 30_000 },
  );

  const sources = useMemo(() => {
    const s = new Set<string>();
    for (const a of feed.data ?? []) s.add(a.source);
    return ["all", ...Array.from(s).sort()];
  }, [feed.data]);

  const filtered = useMemo(() => {
    const rows = feed.data ?? [];
    return source === "all" ? rows : rows.filter((r) => r.source === source);
  }, [feed.data, source]);

  const positive = (feed.data ?? []).filter((a) => a.analysis?.sentimentLabel === "bullish").length;
  const negative = (feed.data ?? []).filter((a) => a.analysis?.sentimentLabel === "bearish").length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
          News · The wire, with sentiment
        </p>
        <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
          The wire
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-text-secondary)]">
          Every headline our ingestion sees, with sentiment scored by the fast classifier. Filter by tone or source —
          we surface the same wire feed the prediction engine reads.
        </p>
        <div className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-4">
          <Pill label="Total" value={(feed.data ?? []).length.toString()} />
          <Pill label="Bullish" value={positive.toString()} accent="var(--color-up)" />
          <Pill label="Bearish" value={negative.toString()} accent="var(--color-down)" />
          <Pill label="Sources" value={(sources.length - 1).toString()} />
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-1 text-xs">
          {(["all", "bullish", "bearish", "neutral"] as Sentiment[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSentiment(s)}
              className={`rounded-md px-3 py-1.5 capitalize transition-colors ${
                sentiment === s
                  ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] outline-none focus:border-[var(--color-border-strong)]"
        >
          {sources.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "All sources" : s}
            </option>
          ))}
        </select>
      </div>

      {feed.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-12 text-center">
          <p className="font-display text-2xl text-[var(--color-text-primary)]">No headlines match these filters.</p>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Try widening the sentiment filter or selecting "All sources".
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
          <ul className="divide-y divide-[var(--color-border-subtle)]">
            {filtered.map((a) => {
              const tone = sentimentTone(a.analysis?.sentimentLabel);
              const impact = a.analysis?.severity;
              return (
                <li key={a.id}>
                  <a
                    href={a.url ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group grid grid-cols-[auto_1fr_auto] gap-5 px-5 py-5 transition-colors hover:bg-[var(--color-raised)] sm:px-6"
                  >
                    <div className="flex flex-col items-center gap-1.5 pt-1">
                      <span
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em]"
                        style={{ background: tone.bg, color: tone.color }}
                      >
                        {tone.label}
                      </span>
                      {impact ? (
                        <span className="font-mono-numbers text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                          · {impact}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-base leading-snug text-[var(--color-text-primary)] group-hover:underline">
                        {a.title}
                      </p>
                      {a.contentSnippet ? (
                        <p className="mt-1 line-clamp-2 text-[13px] text-[var(--color-text-secondary)]">
                          {a.contentSnippet}
                        </p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                        <span className="font-mono-numbers">{a.source}</span>
                        <span>·</span>
                        <span className="font-mono-numbers">{relativeTime(a.publishedAt)}</span>
                        {a.analysis?.impactSummary ? (
                          <>
                            <span>·</span>
                            <span className="normal-case tracking-normal text-[11px] italic text-[var(--color-text-secondary)]">
                              AI: {a.analysis.impactSummary.slice(0, 80)}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-start text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                      <span className="opacity-0 transition-opacity group-hover:opacity-100">Read →</span>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <footer className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
        News is informational only. We never recommend trades.{" "}
        <Link href="/methodology" className="underline">
          How we source →
        </Link>
      </footer>
    </div>
  );
}

function Pill({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3">
      <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">{label}</p>
      <p
        className="mt-1 font-mono-numbers text-2xl"
        style={{ color: accent ?? "var(--color-text-primary)" }}
      >
        {value}
      </p>
    </div>
  );
}
