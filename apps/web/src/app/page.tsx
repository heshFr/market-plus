"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { BrandMark, BrandWordmark } from "@/components/shared/brand-mark";
import { GradientMeshBg } from "@/components/3d/gradient-mesh-bg";
import { SpotlightCard } from "@/components/3d/spotlight-card";
import { TrendingFeed } from "@/components/dashboard/trending-feed";
import { BackgroundBeams } from "@/components/3d/background-beams";
import { MeteorShower } from "@/components/3d/meteor-shower";
import { NumberTicker } from "@/components/3d/number-ticker";

const RealisticEarth = dynamic(
  () => import("@/components/3d/realistic-earth").then((m) => m.RealisticEarth),
  { ssr: false, loading: () => <div className="skeleton h-[500px] w-full rounded-3xl" /> },
);

const HeroOrbs = dynamic(() => import("@/components/3d/hero-orbs").then((m) => m.HeroOrbs), {
  ssr: false,
  loading: () => <div className="skeleton h-[480px] w-full rounded-3xl" />,
});

const EventArcsGlobe = dynamic(
  () => import("@/components/3d/event-arcs-globe").then((m) => m.EventArcsGlobe),
  { ssr: false, loading: () => <div className="skeleton h-[560px] w-full rounded-3xl" /> },
);

const Sparkles = dynamic(() => import("@/components/3d/sparkles").then((m) => m.Sparkles), {
  ssr: false,
  loading: () => null,
});

export default function HomePage() {
  const feed = trpc.events.feed.useQuery({ limit: 6 }, { staleTime: 60_000 });
  const snapshot = trpc.events.todaySnapshot.useQuery(undefined, { staleTime: 60_000 });
  const eventsWithInsights = (feed.data ?? []).filter((e) => e.insights.length > 0);
  const lead = eventsWithInsights[0];
  const tickerItems = eventsWithInsights.slice(0, 5);

  return (
    <div className="relative isolate min-h-screen bg-canvas text-text-primary">
      <GradientMeshBg />
      {/* Top nav */}
      <nav className="sticky top-0 z-30 border-b border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={32} />
            <BrandWordmark className="text-base" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              Browse as guest →
            </Link>
            <Link
              href="/login"
              className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="btn-magnetic rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-canvas)] hover:opacity-90"
            >
              Start free
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero — with background beams + meteor shower for premium 3D feel */}
      <section className="relative border-b border-[var(--color-border-subtle)] overflow-hidden">
        <BackgroundBeams />
        <MeteorShower count={14} />
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div className="flex flex-col justify-center">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
              Event-first markets companion
            </p>
            <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)] sm:text-7xl">
              When the world moves,
              <br />
              <span className="text-gradient-up">know why your money</span>
              <br />
              <span className="text-[var(--color-text-secondary)]">does too.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base text-[var(--color-text-secondary)] sm:text-lg leading-relaxed">
              MarketPulse turns real-world events — elections, earnings, wars, rate decisions, tech launches — into plain-English explanations of which stocks and cryptos might move, and why.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="btn-magnetic rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-5 py-2.5 text-sm font-medium uppercase tracking-wider text-[var(--color-canvas)] shadow-lg hover:opacity-90"
              >
                Start free →
              </Link>
              <Link
                href="/methodology"
                className="btn-magnetic rounded-md border border-[var(--color-border-strong)] px-5 py-2.5 text-sm uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-raised)]"
              >
                How it works
              </Link>
            </div>
            <p className="mt-6 text-xs text-[var(--color-text-tertiary)]">
              Currently watching{" "}
              <NumberTicker
                value={snapshot.data?.events24h ?? 248}
                className="font-mono-numbers text-[var(--color-text-primary)]"
              />{" "}
              events ·{" "}
              <NumberTicker
                value={snapshot.data?.byDirection.up ?? 32}
                className="font-mono-numbers text-[var(--color-up)]"
              />{" "}
              up ·{" "}
              <NumberTicker
                value={snapshot.data?.byDirection.down ?? 18}
                className="font-mono-numbers text-[var(--color-down)]"
              />{" "}
              down
            </p>
          </div>
          <div className="relative h-[420px] lg:h-[500px]">
            <div className="glass-card gradient-border h-full overflow-hidden rounded-3xl">
              <HeroOrbs height={500} />
            </div>
            <div className="aurora pointer-events-none absolute -bottom-1 inset-x-8 h-px opacity-70" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Live feed strip */}
      <section className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
        <div className="mx-auto max-w-6xl px-5 py-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)] mb-3">
            Live · what just happened
          </p>
          {feed.isLoading || tickerItems.length === 0 ? (
            <div className="skeleton h-6 w-full rounded" />
          ) : (
            <ul className="divide-y divide-[var(--color-border-subtle)]">
              {tickerItems.map((e) => {
                const top = e.insights[0];
                return (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="line-clamp-1 text-[var(--color-text-secondary)]">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] mr-2">
                        {e.source}
                      </span>
                      {e.title}
                    </span>
                    {top ? (
                      <span
                        className="shrink-0 rounded-md px-2 py-0.5 font-mono-numbers text-xs"
                        style={{
                          color:
                            top.direction === "up"
                              ? "var(--color-up)"
                              : top.direction === "down"
                              ? "var(--color-down)"
                              : "var(--color-neutral)",
                          background:
                            top.direction === "up"
                              ? "rgba(78,164,106,0.12)"
                              : top.direction === "down"
                              ? "rgba(194,84,80,0.12)"
                              : "rgba(201,168,106,0.12)",
                        }}
                      >
                        {top.symbol}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-[var(--color-border-subtle)]">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
            How it works
          </p>
          <h2 className="mt-2 font-display text-4xl text-[var(--color-text-primary)]">
            Events happen → We explain → You decide.
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                k: "01",
                title: "We watch the world",
                body: "GDELT, GNews, NewsAPI, Marketaux, FRED. Every 10 minutes, we pull thousands of events across macro, earnings, regulatory, geopolitical, and crypto categories.",
                accent: "rgba(78, 164, 106, 0.18)",
              },
              {
                k: "02",
                title: "AI explains the link",
                body: "For each event, Claude (with Groq fallback) reasons about which assets in our coverage universe might respond — direction, confidence, time horizon, what would invalidate it.",
                accent: "rgba(201, 168, 106, 0.18)",
              },
              {
                k: "03",
                title: "You read at your level",
                body: "Toggle between Learn (plain English, jargon-free) and Expert (raw scores, indicators, precedent). Same insight, two voices.",
                accent: "rgba(194, 84, 80, 0.16)",
              },
            ].map((step) => (
              <SpotlightCard key={step.k} accent={step.accent} innerClassName="p-6">
                <p className="font-mono-numbers text-sm text-[var(--color-text-tertiary)]">{step.k}</p>
                <h3 className="mt-2 font-display text-xl text-[var(--color-text-primary)]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">{step.body}</p>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* LIVE GLOBE — 10 markets, real-time status dots */}
      <section className="relative border-b border-[var(--color-border-subtle)]">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
                One world, ten markets
              </p>
              <h2 className="mt-3 font-display text-4xl leading-[1.05] tracking-[-0.02em] text-[var(--color-text-primary)] sm:text-5xl">
                When NYSE sleeps,
                <br />
                <span className="text-gradient-up">Mumbai opens.</span>
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[var(--color-text-secondary)]">
                The world's exchanges hand the baton off every few hours. Our ingestion never sleeps — Tokyo open,
                London cross, NYSE close, RBI press conference, all into the same wire.
              </p>
              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                <Pill color="var(--color-up)" label="Open · Up" value="•" />
                <Pill color="var(--color-down)" label="Open · Down" value="•" />
                <Pill color="var(--color-text-tertiary)" label="Closed" value="•" />
              </div>
            </div>
            <div className="relative h-[460px] lg:h-[540px]">
              <div className="glass-card gradient-border h-full overflow-hidden rounded-3xl">
                <EventArcsGlobe height={540} />
              </div>
              <p className="absolute right-4 top-4 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)]/85 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)] backdrop-blur">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-up)] pulse-live mr-1.5" />
                Live · arcs to your portfolio
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* TRENDING preview — events + impacted stocks together */}
      <section className="border-b border-[var(--color-border-subtle)]">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <TrendingFeed limit={6} />
        </div>
      </section>

      {/* A live story */}
      {lead ? (
        <section className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
              Real example · happening now
            </p>
            <h2 className="mt-3 font-display text-3xl text-[var(--color-text-primary)] sm:text-4xl">
              {lead.title}
            </h2>
            {lead.insights[0]?.explanationBeginner ? (
              <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[var(--color-text-secondary)]">
                {lead.insights[0].explanationBeginner}
              </p>
            ) : null}
            <div className="mt-6 flex items-center gap-3">
              <span className="rounded-md border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-2.5 py-1 font-mono-numbers text-xs text-[var(--color-text-primary)]">
                {lead.insights[0]?.symbol}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                {lead.insights[0]?.confidenceLevel} confidence
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">·</span>
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                Not advice. Educational.
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {/* What we are NOT */}
      <section className="border-b border-[var(--color-border-subtle)]">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
            Honesty
          </p>
          <h2 className="mt-2 font-display text-4xl text-[var(--color-text-primary)]">What MarketPulse is NOT.</h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              "We are not a trading bot.",
              "We are not a financial advisor.",
              "We are not a stock tip service.",
              "We are not guaranteeing returns.",
            ].map((line) => (
              <li
                key={line}
                className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3 text-base text-[var(--color-text-primary)]"
              >
                <span className="text-[var(--color-down)] mr-2">×</span>
                {line}
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-[var(--color-text-secondary)]">
            We never tell you to buy, sell, or invest. We describe probability, reasoning, and context.
            The decision is always yours. Past events do not predict future results.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="border-b border-[var(--color-border-subtle)]">
        <div className="mx-auto max-w-6xl px-5 py-24 text-center">
          <h2 className="font-display text-5xl text-[var(--color-text-primary)] sm:text-6xl">
            Start reading the markets
            <br />
            in plain English.
          </h2>
          <p className="mt-5 text-base text-[var(--color-text-secondary)]">
            Free at launch. No credit card. Switch to Expert when you outgrow Learn.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-6 py-3 text-sm font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
          >
            Create your account →
          </Link>
        </div>
      </section>

      <footer className="bg-[var(--color-canvas)]">
        <div className="mx-auto max-w-6xl px-5 py-10 text-[11px] leading-relaxed text-[var(--color-text-tertiary)]">
          <p>
            MarketPulse provides educational information and AI-generated analysis of publicly available data.
            We are not a registered investment advisor or research analyst. Nothing on this platform constitutes a
            recommendation to buy, sell, or hold any security or asset. Past events do not predict future results.
            You may lose money. Consult a qualified professional before making financial decisions.
          </p>
          <nav className="mt-3 flex flex-wrap gap-x-4 gap-y-1 uppercase tracking-wider">
            <Link href="/methodology" className="hover:text-[var(--color-text-secondary)]">Methodology</Link>
            <Link href="/terms" className="hover:text-[var(--color-text-secondary)]">Terms</Link>
            <Link href="/privacy" className="hover:text-[var(--color-text-secondary)]">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function Pill({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2">
      <p className="font-mono-numbers text-2xl leading-none" style={{ color }}>
        {value}
      </p>
      <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">{label}</p>
    </div>
  );
}
