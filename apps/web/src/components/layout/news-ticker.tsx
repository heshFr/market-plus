"use client";

import Link from "next/link";
import { useState } from "react";
import { trpc } from "@/lib/trpc";

interface TickerItem {
  id: string;
  title: string;
  source: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low" | null;
  symbol?: string;
  direction?: "up" | "down" | "unclear";
}

const DEMO_TICKER: TickerItem[] = [
  { id: "t1",  title: "RBI holds repo rate at 6.5% — MPC vote splits 5-1",                    source: "RBI",       category: "monetary",   severity: "high",   symbol: "NIFTY50",   direction: "up"   },
  { id: "t2",  title: "Brent crude crosses $92 as OPEC+ extends output cuts",                 source: "Reuters",   category: "commodity",  severity: "high",   symbol: "ONGC",      direction: "up"   },
  { id: "t3",  title: "Reliance Q2 net profit beats estimates · retail revenue +23%",         source: "MC",        category: "earnings",   severity: "high",   symbol: "RELIANCE",  direction: "up"   },
  { id: "t4",  title: "TCS guidance held flat — Europe BFSI softness continues",              source: "BSE",       category: "earnings",   severity: "medium", symbol: "TCS",       direction: "down" },
  { id: "t5",  title: "SEBI tightens AIF disclosure norms, public comments invited",          source: "SEBI",      category: "regulatory", severity: "medium" },
  { id: "t6",  title: "FII net sellers ₹1,240cr in cash; DII absorb with ₹1,580cr buy",       source: "NSDL",      category: "macro",      severity: "high" },
  { id: "t7",  title: "Adani Group denies fresh allegations; promoter family rebuts report",  source: "Marketaux", category: "regulatory", severity: "high",   symbol: "ADANIENT",  direction: "down" },
  { id: "t8",  title: "Block deal: Morgan Stanley buys 12L ADANIENT @ ₹2,778 from GQG",       source: "NSE",       category: "block",      severity: "medium", symbol: "ADANIENT",  direction: "up"   },
  { id: "t9",  title: "Fed minutes hint at delayed cuts — INR weakens 8 paise vs USD",        source: "Reuters",   category: "monetary",   severity: "high",   symbol: "INRUSD",    direction: "down" },
  { id: "t10", title: "Nifty Bank tops 50,000 intraday on PSU rebound; SBI +1.4%",            source: "NSE",       category: "macro",      severity: "medium", symbol: "BANKNIFTY", direction: "up"   },
];

function severityColor(s: TickerItem["severity"]): string {
  if (s === "critical") return "var(--color-down)";
  if (s === "high")     return "var(--color-neutral)";
  return "var(--color-text-secondary)";
}

/**
 * Bloomberg-style scrolling headline ticker. Marquees a 30+ event feed
 * across the full width. Pulls from `events.feed`; falls back to a 10-item
 * demo set when the DB is empty.
 */
export function NewsTicker() {
  const feed = trpc.events.feed.useQuery({ limit: 30 }, { staleTime: 30_000 });
  const [paused, setPaused] = useState(false);

  const live: TickerItem[] = (feed.data ?? [])
    .map((e) => {
      const top = e.insights[0];
      return {
        id: e.id,
        title: e.title,
        source: e.source,
        category: e.categories?.[0] ?? "macro",
        severity: (e.severity ?? null) as TickerItem["severity"],
        symbol: top?.symbol,
        direction: (top?.direction ?? undefined) as TickerItem["direction"] | undefined,
      };
    })
    .filter((t) => t.title?.length);

  const items = live.length >= 5 ? live : DEMO_TICKER;
  const doubled = [...items, ...items]; // duplicate so the loop is seamless

  return (
    <div
      className="relative flex items-stretch overflow-hidden border-b border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/95 backdrop-blur"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Left anchor — "WIRE" badge with live pulse */}
      <div className="z-20 flex shrink-0 items-center gap-2 border-r border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-4 py-2.5">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-down)] pulse-live" />
        <span className="font-display text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
          Wire
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {/* Edge fades so headlines feather in/out at the borders */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[var(--color-canvas)] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[var(--color-canvas)] to-transparent" />

        <div
          className="flex items-center gap-10 whitespace-nowrap py-2.5"
          style={{
            animation: `ticker-scroll ${items.length * 6}s linear infinite`,
            animationPlayState: paused ? "paused" : "running",
          }}
        >
          {doubled.map((item, i) => (
            <Link
              key={`${item.id}-${i}`}
              href={item.symbol ? `/asset/${item.symbol}` : `/event/${item.id}`}
              className="group inline-flex items-center gap-2.5 text-[12px] transition-colors"
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ background: severityColor(item.severity) }}
              />
              <span className="font-mono-numbers text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                {item.source}
              </span>
              <span className="text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]">
                {item.title}
              </span>
              {item.symbol ? (
                <span
                  className="rounded-md px-1.5 py-0.5 font-mono-numbers text-[10px] uppercase tracking-[0.16em]"
                  style={{
                    color:
                      item.direction === "up" ? "var(--color-up)" :
                      item.direction === "down" ? "var(--color-down)" :
                      "var(--color-neutral)",
                    background:
                      item.direction === "up" ? "rgba(78,164,106,0.12)" :
                      item.direction === "down" ? "rgba(194,84,80,0.12)" :
                      "var(--color-canvas)",
                  }}
                >
                  {item.direction === "up" ? "↑" : item.direction === "down" ? "↓" : "·"} {item.symbol}
                </span>
              ) : null}
              <span className="text-[var(--color-border-strong)]">·</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
