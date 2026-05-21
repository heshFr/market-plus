"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useUiMode } from "@/hooks/use-ui-mode";
import { ClientTime } from "@/components/shared/client-time";

type Severity = "critical" | "high" | "medium" | "low";

interface ImpactedStock {
  symbol: string;
  direction: "up" | "down" | "unclear";
  calibratedConfidence: number | null;
  rawConfidence: number | null;
  explanationBeginner: string | null;
  explanationExpert: string | null;
  horizon: string | null;
}

interface TrendingEvent {
  id: string;
  title: string;
  summary: string | null;
  source: string;
  detectedAt: Date | string;
  severity: Severity;
  category: string;
  regions: string[];
  url: string | null;
  impacted: ImpactedStock[];
}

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

function severityMeta(s: Severity) {
  switch (s) {
    case "critical": return { label: "Breaking",  color: "var(--color-down)",      bg: "rgba(194,84,80,0.15)" };
    case "high":     return { label: "Hot",       color: "var(--color-neutral)",   bg: "rgba(201,168,106,0.18)" };
    case "medium":   return { label: "Normal",    color: "var(--color-text-secondary)", bg: "var(--color-canvas)" };
    default:         return { label: "Low",       color: "var(--color-text-tertiary)",  bg: "var(--color-canvas)" };
  }
}

const DEMO_TRENDING: TrendingEvent[] = [
  {
    id: "demo-1",
    title: "RBI holds repo rate at 6.5% — MPC vote splits 5-1 on rate trajectory",
    summary: "Reserve Bank of India keeps benchmark unchanged for the seventh consecutive meeting, with one member dissenting toward a 25bp cut.",
    source: "RBI",
    detectedAt: new Date(Date.now() - 8 * 60_000),
    severity: "high",
    category: "monetary",
    regions: ["in"],
    url: null,
    impacted: [
      { symbol: "NIFTY50",   direction: "up",   calibratedConfidence: 0.68, rawConfidence: 0.74, explanationBeginner: "Steady rates plus dovish dissent supports risk appetite. Banks and rate-sensitives bid.", explanationExpert: "Hold + dovish dissent narrows 10Y yield by 4bp, rotates flows to banks and consumer discretionary. ATR expansion expected.", horizon: "intraday" },
      { symbol: "BANKNIFTY", direction: "up",   calibratedConfidence: 0.71, rawConfidence: 0.79, explanationBeginner: "Banks benefit from stable funding costs and improving credit transmission.", explanationExpert: "NIM headwind unchanged. CD ratio at 78% leaves room for credit-led earnings surprises.", horizon: "short" },
      { symbol: "INRUSD",    direction: "down", calibratedConfidence: 0.58, rawConfidence: 0.62, explanationBeginner: "INR weakens marginally on hold vs. expectation of slight hawkish lean.", explanationExpert: "Carry compresses 8bp; CFTC long-rupee positioning at 0.6σ above 90d mean.", horizon: "intraday" },
    ],
  },
  {
    id: "demo-2",
    title: "Brent crude crosses $92 as Middle East tensions escalate, OPEC+ extends cuts",
    summary: "Crude rallies 2.8% intraday after coordinated OPEC+ output extension and a fresh round of Red Sea shipping disruptions.",
    source: "Reuters",
    detectedAt: new Date(Date.now() - 27 * 60_000),
    severity: "high",
    category: "commodity",
    regions: ["global"],
    url: null,
    impacted: [
      { symbol: "ONGC",     direction: "up",   calibratedConfidence: 0.74, rawConfidence: 0.82, explanationBeginner: "Upstream Indian oil benefits directly from higher Brent realisations.", explanationExpert: "Net realisation rises ~₹450/bbl. EPS sensitivity: every $1 = ~1.2% incremental EPS.", horizon: "short" },
      { symbol: "RELIANCE", direction: "down", calibratedConfidence: 0.61, rawConfidence: 0.66, explanationBeginner: "Refining margins compress when crude rises faster than product prices.", explanationExpert: "GRM headwind ~$1.4/bbl. Petchem cracker spreads also compress 4-6% over the next 5 sessions.", horizon: "short" },
      { symbol: "BPCL",     direction: "down", calibratedConfidence: 0.66, rawConfidence: 0.70, explanationBeginner: "Marketing margins on petrol/diesel squeezed if retail prices stay frozen.", explanationExpert: "Under-recovery risk reappears. State-elections constraint on price hikes adds 2-week lag.", horizon: "intraday" },
      { symbol: "IOC",      direction: "down", calibratedConfidence: 0.65, rawConfidence: 0.69, explanationBeginner: "Same dynamic as BPCL — marketing margins under pressure.", explanationExpert: "Inventory gain partially offsets — Q-on-Q realisation up ~6%, marketing GP compresses ~8%.", horizon: "intraday" },
    ],
  },
  {
    id: "demo-3",
    title: "Reliance Q2 net profit beats estimates, retail revenue up 23%",
    summary: "RIL reports ₹19,200 crore consolidated net profit vs. consensus of ₹18,300 crore. Jio ARPU steady at ₹181.",
    source: "MoneyControl",
    detectedAt: new Date(Date.now() - 52 * 60_000),
    severity: "high",
    category: "earnings",
    regions: ["in"],
    url: null,
    impacted: [
      { symbol: "RELIANCE", direction: "up", calibratedConfidence: 0.78, rawConfidence: 0.84, explanationBeginner: "Beat across retail + telecom segments while energy held flat. Consensus revising up.", explanationExpert: "Retail EBITDA +28% YoY beats consensus by 6%. Jio ARPU stable. Energy ROCE soft at 12.4%.", horizon: "medium" },
      { symbol: "DMART",    direction: "down", calibratedConfidence: 0.59, rawConfidence: 0.64, explanationBeginner: "Reliance Retail's growth narrows DMart's market-share advantage.", explanationExpert: "Reliance Retail SSSG +18% YoY vs. DMart's +9.4%. SoTP discount on DMart should widen.", horizon: "medium" },
    ],
  },
  {
    id: "demo-4",
    title: "SEBI tightens disclosure norms for AIF investments in unlisted instruments",
    summary: "New consultation paper proposes stricter reporting cycles and concentration limits for Category-III AIFs.",
    source: "SEBI",
    detectedAt: new Date(Date.now() - 96 * 60_000),
    severity: "medium",
    category: "regulatory",
    regions: ["in"],
    url: null,
    impacted: [
      { symbol: "HDFCAMC",  direction: "down", calibratedConfidence: 0.56, rawConfidence: 0.62, explanationBeginner: "Stricter disclosure increases compliance cost; near-term flows could pause.", explanationExpert: "AUM contribution from Cat-III AIFs ~6%. Annual compliance cost +₹14-18cr; <1% PAT drag.", horizon: "short" },
      { symbol: "NIPPONLIF", direction: "down", calibratedConfidence: 0.54, rawConfidence: 0.58, explanationBeginner: "Same compliance pressure across the AMC sector.", explanationExpert: "Smaller AUM base means proportionally higher compliance friction.", horizon: "short" },
    ],
  },
  {
    id: "demo-5",
    title: "TCS guidance held flat; deal pipeline strong but commentary cautious on Europe",
    summary: "TCS maintains FY constant-currency growth band at 4-5%. BSI improves but BFSI Europe stays soft.",
    source: "BSE",
    detectedAt: new Date(Date.now() - 150 * 60_000),
    severity: "medium",
    category: "earnings",
    regions: ["in"],
    url: null,
    impacted: [
      { symbol: "TCS",     direction: "down", calibratedConfidence: 0.59, rawConfidence: 0.64, explanationBeginner: "Cautious Europe commentary offsets strong order book. Market expected an upgrade.", explanationExpert: "TCV $9.6B beats consensus, but commentary on Europe BFSI delays a band upgrade. Mean reversion likely.", horizon: "intraday" },
      { symbol: "INFY",    direction: "down", calibratedConfidence: 0.55, rawConfidence: 0.61, explanationBeginner: "Read-through to peers — Europe softness usually affects all major Indian IT.", explanationExpert: "Infosys' Europe exposure is 24% of revenue. Q-on-Q growth risk skews to downside.", horizon: "intraday" },
      { symbol: "WIPRO",   direction: "down", calibratedConfidence: 0.52, rawConfidence: 0.58, explanationBeginner: "Same Europe read-through, smaller cap.", explanationExpert: "Wipro Europe exposure 27%. Higher sensitivity to BFSI client decisions.", horizon: "intraday" },
    ],
  },
];

interface TrendingFeedProps {
  limit?: number;
}

export function TrendingFeed({ limit = 8 }: TrendingFeedProps) {
  const { mode } = useUiMode();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const feed = trpc.events.feed.useQuery({ limit }, { staleTime: 30_000 });

  // Map live data into the unified TrendingEvent shape
  const liveEvents: TrendingEvent[] = useMemo(() => {
    const rows = (feed.data ?? []).filter((e) => e.insights.length > 0);
    return rows.map((e) => ({
      id: e.id,
      title: e.title,
      summary: e.summary ?? null,
      source: e.source,
      detectedAt: e.detectedAt,
      severity: (e.severity ?? "medium") as Severity,
      category: e.categories?.[0] ?? "macro",
      regions: e.regions ?? [],
      url: e.url ?? null,
      impacted: e.insights.slice(0, 6).map((i) => ({
        symbol: i.symbol,
        direction: (i.direction ?? "unclear") as "up" | "down" | "unclear",
        calibratedConfidence: i.calibratedConfidence != null ? Number(i.calibratedConfidence) : null,
        rawConfidence: i.confidenceScore != null ? Number(i.confidenceScore) : null,
        explanationBeginner: i.explanationBeginner ?? null,
        explanationExpert: i.explanationExpert ?? null,
        horizon: i.timeHorizon ?? null,
      })),
    }));
  }, [feed.data]);

  const isDemo = liveEvents.length === 0 && !feed.isLoading;
  const events = liveEvents.length > 0 ? liveEvents : DEMO_TRENDING;

  return (
    <section className="glass-card gradient-border overflow-hidden rounded-3xl">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-border-subtle)] px-6 py-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-2 w-2 rounded-full bg-[var(--color-down)] pulse-live" />
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Trending right now
            </p>
            {isDemo ? (
              <span className="rounded-full border border-[var(--color-neutral)]/30 bg-[var(--color-neutral)]/12 px-2 py-0.5 font-mono-numbers text-[9px] uppercase tracking-[0.16em] text-[var(--color-neutral)]">
                Demo
              </span>
            ) : null}
          </div>
          <h2 className="mt-1 font-display text-3xl text-[var(--color-text-primary)]">
            What's moving the world, and which stocks feel it
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-secondary)]">
            Each card pairs a real-world event with the symbols our deep reasoner thinks will respond. Click any
            stock chip for the supporting reasoning. Click the event for the full chain.
          </p>
        </div>
      </header>

      <div className="divide-y divide-[var(--color-border-subtle)]">
        {feed.isLoading && !isDemo ? (
          <div className="space-y-4 p-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-xl text-[var(--color-text-primary)]">Quiet hour.</p>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              The wire is quiet. New trending events appear every 10 minutes.
            </p>
          </div>
        ) : (
          events.map((event, i) => (
            <TrendingCard
              key={event.id}
              event={event}
              rank={i + 1}
              expanded={expandedId === event.id}
              onToggle={() => setExpandedId((cur) => (cur === event.id ? null : event.id))}
              mode={mode}
            />
          ))
        )}
      </div>
    </section>
  );
}

function TrendingCard({
  event,
  rank,
  expanded,
  onToggle,
  mode,
}: {
  event: TrendingEvent;
  rank: number;
  expanded: boolean;
  onToggle: () => void;
  mode: "learn" | "expert";
}) {
  const sev = severityMeta(event.severity);
  const isHot = rank <= 3;

  // Up vs down skew across impacted stocks
  const upCount = event.impacted.filter((i) => i.direction === "up").length;
  const downCount = event.impacted.filter((i) => i.direction === "down").length;

  return (
    <article className="group relative px-6 py-5 transition-colors hover:bg-[var(--color-raised)]/40">
      <div className="grid grid-cols-[auto_1fr_auto] items-start gap-5">
        {/* Rank + severity */}
        <div className="flex flex-col items-center gap-1.5">
          <span className="font-mono-numbers text-2xl leading-none text-[var(--color-text-tertiary)]">
            {String(rank).padStart(2, "0")}
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: sev.color, background: sev.bg }}
          >
            {sev.label}
          </span>
          {isHot ? (
            <span className="rounded-full border border-[var(--color-down)]/30 bg-[var(--color-down)]/10 px-1.5 py-0.5 font-mono-numbers text-[9px] uppercase tracking-[0.16em] text-[var(--color-down)]">
              🔥 Top {rank}
            </span>
          ) : null}
        </div>

        {/* Body */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-mono-numbers text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              {event.source}
            </span>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">·</span>
            <ClientTime
              date={event.detectedAt}
              className="font-mono-numbers text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]"
            />
            <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">·</span>
            <span className="rounded-full bg-[var(--color-canvas)] px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)]">
              {event.category}
            </span>
            {event.regions.map((r) => (
              <span
                key={r}
                className="rounded-full bg-[var(--color-canvas)] px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]"
              >
                {r}
              </span>
            ))}
          </div>
          <h3 className="mt-2 font-display text-xl leading-snug text-[var(--color-text-primary)]">
            <Link href={`/event/${event.id}`} className="hover:underline">
              {event.title}
            </Link>
          </h3>
          {event.summary ? (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {event.summary}
            </p>
          ) : null}

          {/* Impacted stock chips */}
          {event.impacted.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {event.impacted.map((s) => (
                <StockChip key={s.symbol} stock={s} />
              ))}
            </div>
          ) : null}
        </div>

        {/* Right column — skew + expand */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-col items-end gap-1 text-right">
            <span className="font-mono-numbers text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              {event.impacted.length} {event.impacted.length === 1 ? "stock" : "stocks"}
            </span>
            {(upCount > 0 || downCount > 0) ? (
              <div className="flex gap-1.5 font-mono-numbers text-[11px]">
                {upCount > 0 ? <span style={{ color: "var(--color-up)" }}>↑ {upCount}</span> : null}
                {downCount > 0 ? <span style={{ color: "var(--color-down)" }}>↓ {downCount}</span> : null}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onToggle}
            className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2.5 py-1 text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
          >
            {expanded ? "Collapse ↑" : "Reasoning ↓"}
          </button>
        </div>
      </div>

      {/* Expanded — per-stock reasoning */}
      {expanded && event.impacted.length > 0 ? (
        <div className="mt-4 grid gap-2 border-t border-[var(--color-border-subtle)] pt-4 sm:grid-cols-2">
          {event.impacted.map((s) => {
            const explanation = mode === "expert" ? s.explanationExpert ?? s.explanationBeginner : s.explanationBeginner ?? s.explanationExpert;
            const conf = s.calibratedConfidence ?? s.rawConfidence ?? 0;
            return (
              <div
                key={s.symbol}
                className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 p-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DirectionGlyph direction={s.direction} />
                    <Link
                      href={`/asset/${s.symbol}`}
                      className="font-mono-numbers text-sm font-semibold text-[var(--color-text-primary)] hover:underline"
                    >
                      {s.symbol}
                    </Link>
                  </div>
                  <span className="font-mono-numbers text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                    {(conf * 100).toFixed(0)}% · {s.horizon ?? "—"}
                  </span>
                </div>
                {explanation ? (
                  <p className="mt-2 text-[12px] leading-relaxed text-[var(--color-text-secondary)]">
                    {explanation}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </article>
  );
}

function StockChip({ stock }: { stock: ImpactedStock }) {
  const conf = stock.calibratedConfidence ?? stock.rawConfidence ?? 0;
  const isUp = stock.direction === "up";
  const isDown = stock.direction === "down";
  const color = isUp ? "var(--color-up)" : isDown ? "var(--color-down)" : "var(--color-neutral)";
  const bg = isUp ? "rgba(78,164,106,0.13)" : isDown ? "rgba(194,84,80,0.13)" : "rgba(201,168,106,0.13)";

  return (
    <Link
      href={`/asset/${stock.symbol}`}
      className="group/chip inline-flex items-center gap-1.5 rounded-md border border-transparent px-2 py-1 transition-colors hover:border-[var(--color-border-strong)]"
      style={{ background: bg }}
    >
      <span style={{ color }} className="font-mono-numbers text-xs">
        {isUp ? "↑" : isDown ? "↓" : "→"}
      </span>
      <span className="font-mono-numbers text-xs font-semibold text-[var(--color-text-primary)]">
        {stock.symbol}
      </span>
      <span className="font-mono-numbers text-[10px] text-[var(--color-text-tertiary)]">
        {(conf * 100).toFixed(0)}%
      </span>
    </Link>
  );
}

function DirectionGlyph({ direction }: { direction: "up" | "down" | "unclear" }) {
  const isUp = direction === "up";
  const isDown = direction === "down";
  return (
    <span
      className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono-numbers text-[11px]"
      style={{
        background: isUp ? "rgba(78,164,106,0.16)" : isDown ? "rgba(194,84,80,0.16)" : "var(--color-canvas)",
        color: isUp ? "var(--color-up)" : isDown ? "var(--color-down)" : "var(--color-text-tertiary)",
      }}
    >
      {isUp ? "↑" : isDown ? "↓" : "•"}
    </span>
  );
}
