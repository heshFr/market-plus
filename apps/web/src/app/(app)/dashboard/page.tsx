"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useUiMode } from "@/hooks/use-ui-mode";
import { BriefingIntro } from "@/components/dashboard/briefing-intro";
import { MacroStrip } from "@/components/dashboard/macro-strip";
import { ConvictionStack } from "@/components/dashboard/conviction-stack";
import { CalendarLane } from "@/components/dashboard/calendar-lane";
import { TrendingFeed } from "@/components/dashboard/trending-feed";
import { BackgroundBeams } from "@/components/3d/background-beams";
import { MeteorShower } from "@/components/3d/meteor-shower";

// Three.js bundles are heavy — load only on the client, render skeleton during SSR
const HeroOrbs = dynamic(() => import("@/components/3d/hero-orbs").then((m) => m.HeroOrbs), {
  ssr: false,
  loading: () => <div className="skeleton h-[360px] w-full rounded-2xl" />,
});

const RealisticEarth = dynamic(
  () => import("@/components/3d/realistic-earth").then((m) => m.RealisticEarth),
  { ssr: false, loading: () => <div className="skeleton h-[480px] w-full rounded-2xl" /> },
);

const EventArcsGlobe = dynamic(
  () => import("@/components/3d/event-arcs-globe").then((m) => m.EventArcsGlobe),
  { ssr: false, loading: () => <div className="skeleton h-[560px] w-full rounded-2xl" /> },
);

const Sparkles = dynamic(() => import("@/components/3d/sparkles").then((m) => m.Sparkles), {
  ssr: false,
  loading: () => null,
});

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

export default function DashboardPage() {
  const { mode, setMode } = useUiMode();
  const profile = trpc.user.getProfile.useQuery();
  const snapshot = trpc.events.todaySnapshot.useQuery(undefined, { staleTime: 30_000 });
  const watchlist = trpc.watchlists.default.useQuery();
  const trackRecord = trpc.insights.trackRecordSummary.useQuery();
  const feed = trpc.events.feed.useQuery({ limit: 14 }, { staleTime: 30_000 });
  const topConvictions = trpc.events.topConvictions.useQuery(
    { limit: 6, minConfidence: 0.55 },
    { staleTime: 30_000 },
  );

  const otherEvents = useMemo(
    () => (feed.data ?? []).filter((e) => e.insights.length === 0).slice(0, 8),
    [feed.data],
  );

  // Map top-conviction insights into the 3D hero scene
  const heroOrbs = useMemo(
    () =>
      (topConvictions.data ?? []).slice(0, 6).map((c) => ({
        symbol: c.symbol,
        direction: c.direction,
        confidence: c.calibratedConfidence ?? c.rawConfidence ?? 0.6,
      })),
    [topConvictions.data],
  );

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-10 px-6 py-10 sm:px-8 lg:px-10">
      {/* MASTHEAD — with sparkle field + beams */}
      <header className="relative space-y-6 border-b border-[var(--color-border-subtle)] pb-6">
        <div className="absolute inset-0 -z-10 opacity-50">
          <Sparkles density={300} maxSize={1.2} speed={0.6} color="#e8e4d8" />
        </div>
        <BackgroundBeams />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <p className="font-display text-base italic text-[var(--color-text-secondary)]">
              MarketPulse
            </p>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Edition · Vol. I
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-0.5 text-[10px] uppercase tracking-wider">
            {(["learn", "expert"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded px-2.5 py-1 transition-colors ${
                  mode === m
                    ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <BriefingIntro
          events24h={snapshot.data?.events24h}
          insights24h={snapshot.data?.insights24h}
          displayName={profile.data?.displayName}
        />
      </header>

      {/* 3D HERO — floating glass orbs, one per top conviction */}
      <section className="relative">
        <div className="glass-card gradient-border overflow-hidden rounded-3xl">
          <div className="grain absolute inset-0" aria-hidden="true" />
          <HeroOrbs orbs={heroOrbs} height={380} />
          <div className="pointer-events-none absolute left-6 top-6 max-w-sm">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Live · {heroOrbs.length || 6} calls in orbit
            </p>
            <p className="mt-2 font-display text-xl leading-snug text-[var(--color-text-primary)]">
              Each glass orb is one of today's directional calls — size scales with calibrated confidence.
            </p>
          </div>
          <div className="aurora pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-80" aria-hidden="true" />
        </div>
      </section>

      {/* MACRO STRIP — always visible, the trader's first glance */}
      <MacroStrip />

      {/* TRENDING — events + impacted stocks in one place */}
      <TrendingFeed limit={8} />

      {/* TODAY'S CALLS — the primary surface */}
      <ConvictionStack />

      {/* TWO-COL GRID — calendar + side panels */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <CalendarLane />
        <WatchlistRibbon items={watchlist.data?.items ?? []} loading={watchlist.isLoading} />
      </div>

      {/* WORLD MAP — 10 exchanges, realistic Earth */}
      <section className="glass-card gradient-border overflow-hidden rounded-3xl">
        <div className="grid grid-cols-1 lg:grid-cols-2">
          <div className="flex flex-col justify-center px-8 py-10 lg:px-10 lg:py-12">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              10 exchanges · One ribbon of events
            </p>
            <h2 className="mt-3 font-display text-4xl leading-[1.05] tracking-[-0.02em] text-[var(--color-text-primary)] sm:text-5xl">
              The world doesn't pause.
              <br />
              <span className="text-gradient-up">Neither do we.</span>
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--color-text-secondary)]">
              Mumbai opens at 09:15 IST. Frankfurt at 12:30. New York at 19:00. Tokyo at 05:00.
              Our ingestion is awake on all of them — and every event funnels into the same wire above.
            </p>
            <div className="mt-6 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)]">
              {["NSE", "BSE", "NYSE", "LSE", "TSE", "HKEX", "SSE", "FRA", "ASX", "B3"].map((ex) => (
                <span
                  key={ex}
                  className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2.5 py-1 font-mono-numbers"
                >
                  {ex}
                </span>
              ))}
            </div>
          </div>
          <div className="relative h-[420px] lg:h-[560px]">
            <EventArcsGlobe height={560} />
          </div>
        </div>
      </section>

      {/* OTHER NEWS — wire from feed */}
      <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
        <header className="border-b border-[var(--color-border-subtle)] px-6 py-5">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">Also on the wire</p>
          <h2 className="mt-1 font-display text-2xl text-[var(--color-text-primary)]">Other notable events</h2>
        </header>
        <div className="divide-y divide-[var(--color-border-subtle)]">
          {feed.isLoading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-12 w-full rounded" />
              ))}
            </div>
          ) : otherEvents.length === 0 ? (
            <p className="px-6 py-8 text-sm text-[var(--color-text-tertiary)]">
              Quiet wire — no other events pulled in the last two hours.
            </p>
          ) : (
            otherEvents.map((e) => (
              <Link
                key={e.id}
                href={`/event/${e.id}`}
                className="group flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-6 py-3.5 transition-colors hover:bg-[var(--color-raised)]"
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-mono-numbers text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                    {(e.categories?.[0] ?? "macro").padEnd(10)}
                  </span>
                  <span className="font-display text-[15px] text-[var(--color-text-primary)] group-hover:text-[var(--color-text-primary)]">
                    {e.title}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  <span>{e.source}</span>
                  <span className="font-mono-numbers">{relativeTime(e.detectedAt)}</span>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* TRACK-RECORD STRIP */}
      <TrackRecordStrip
        totalResolved={trackRecord.data?.totalResolved ?? 0}
        hits={trackRecord.data?.hits ?? 0}
        hitRate={trackRecord.data?.hitRate ?? 0}
        brier={trackRecord.data?.brierScore ?? null}
      />

      <footer className="border-t border-[var(--color-border-subtle)] pt-4 text-[11px] text-[var(--color-text-tertiary)]">
        Insights are AI-generated and may contain errors. Always verify with primary sources before acting.
        MarketPulse is not a registered investment advisor or research analyst.{" "}
        <Link href="/methodology" className="underline hover:text-[var(--color-text-secondary)]">
          How we work →
        </Link>
      </footer>
    </div>
  );
}

function WatchlistRibbon({
  items,
  loading,
}: {
  items: Array<{ symbol: string; assetType: string }>;
  loading: boolean;
}) {
  return (
    <section className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
      <div className="flex items-center justify-between">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">Your watchlist</p>
        <Link
          href="/watchlist"
          className="text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
        >
          Manage →
        </Link>
      </div>
      {loading ? (
        <div className="mt-4 space-y-2">
          <div className="skeleton h-8 w-full rounded" />
          <div className="skeleton h-8 w-5/6 rounded" />
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-text-tertiary)]">
          Empty. Star a symbol from any call to start tracking it here.
        </p>
      ) : (
        <ul className="mt-4 space-y-1.5">
          {items.slice(0, 8).map((it) => (
            <li key={it.symbol}>
              <Link
                href={`/asset/${it.symbol}`}
                className="flex items-baseline justify-between gap-3 rounded-md border border-transparent px-2 py-1.5 transition-colors hover:border-[var(--color-border-subtle)] hover:bg-[var(--color-canvas)]"
              >
                <span className="font-mono-numbers text-sm text-[var(--color-text-primary)]">{it.symbol}</span>
                <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  {it.assetType}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TrackRecordStrip({
  totalResolved,
  hits,
  hitRate,
  brier,
}: {
  totalResolved: number;
  hits: number;
  hitRate: number;
  brier: number | null;
}) {
  const misses = totalResolved - hits;
  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-gradient-to-br from-[var(--color-surface)] via-[var(--color-surface)] to-[var(--color-raised)]">
      <div className="flex flex-wrap items-stretch divide-x divide-[var(--color-border-subtle)]">
        <div className="min-w-[260px] flex-1 px-6 py-5">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
            Public track record
          </p>
          <p className="mt-2 font-display text-xl leading-snug text-[var(--color-text-primary)]">
            We publish every call — hit or miss. Confidence calibrates itself against the truth.
          </p>
          <Link
            href="/track-record"
            className="mt-3 inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-primary)] underline-offset-4 hover:underline"
          >
            See the receipts →
          </Link>
        </div>
        <Stat label="Resolved" value={totalResolved.toString()} sub="all-time" />
        <Stat
          label="Hit rate"
          value={totalResolved > 0 ? `${(hitRate * 100).toFixed(1)}%` : "—"}
          sub={`${hits} hits · ${misses} misses`}
          accent={
            totalResolved >= 30 && hitRate >= 0.6 ? "var(--color-up)" : "var(--color-text-primary)"
          }
        />
        <Stat
          label="Brier"
          value={brier !== null ? brier.toFixed(3) : "—"}
          sub="lower is sharper"
        />
      </div>
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
}) {
  return (
    <div className="min-w-[140px] px-6 py-5">
      <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">{label}</p>
      <p
        className="mt-2 font-mono-numbers text-3xl leading-none"
        style={{ color: accent ?? "var(--color-text-primary)" }}
      >
        {value}
      </p>
      <p className="mt-2 text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">{sub}</p>
    </div>
  );
}
