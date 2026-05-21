"use client";

import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

interface MacroValue {
  price: number;
  changePct: number | null;
  updatedAt: Date;
}

const MACRO_META: Record<string, { label: string; sub: string; decimals: number; prefix?: string }> = {
  NIFTY50:   { label: "Nifty 50",   sub: "NSE",     decimals: 2 },
  BANKNIFTY: { label: "Bank Nifty", sub: "NSE",     decimals: 2 },
  INDIAVIX:  { label: "India VIX",  sub: "Vol",     decimals: 2 },
  INRUSD:    { label: "INR / USD",  sub: "FX",      decimals: 4 },
  BRENT:     { label: "Brent",      sub: "$/bbl",   decimals: 2, prefix: "$" },
  XAU:       { label: "Gold",       sub: "$/oz",    decimals: 2, prefix: "$" },
};

const ORDER = ["NIFTY50", "BANKNIFTY", "INDIAVIX", "INRUSD", "BRENT", "XAU"] as const;

function formatNumber(n: number, decimals: number): string {
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function MacroCell({
  symbol,
  data,
  loading,
}: {
  symbol: string;
  data: MacroValue | null;
  loading: boolean;
}) {
  const meta = MACRO_META[symbol];
  if (!meta) return null;
  const dir = data?.changePct == null ? null : data.changePct > 0 ? "up" : data.changePct < 0 ? "down" : "flat";
  const accent =
    dir === "up" ? "var(--color-up)" : dir === "down" ? "var(--color-down)" : "var(--color-text-tertiary)";

  return (
    <div className="group flex min-w-[140px] flex-1 flex-col gap-1 border-r border-[var(--color-border-subtle)] px-5 py-3 last:border-r-0">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
          {meta.label}
        </span>
        <span className="font-mono-numbers text-[9px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
          {meta.sub}
        </span>
      </div>
      {loading || !data ? (
        <div className="skeleton mt-1 h-6 w-24 rounded" />
      ) : (
        <div className="flex items-baseline gap-2">
          <span className="font-mono-numbers text-lg leading-none text-[var(--color-text-primary)]">
            {meta.prefix ?? ""}
            {formatNumber(data.price, meta.decimals)}
          </span>
          <span className="font-mono-numbers text-[11px]" style={{ color: accent }}>
            {data.changePct == null ? "—" : `${data.changePct > 0 ? "+" : ""}${data.changePct.toFixed(2)}%`}
          </span>
        </div>
      )}
    </div>
  );
}

export function MacroStrip() {
  const macro = trpc.prices.macroSnapshot.useQuery(undefined, {
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  // Subtle "pulse" on the freshness dot — we don't subscribe to ws yet, but the data is updated every minute.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(i);
  }, []);

  return (
    <section
      aria-label="Macro snapshot"
      className="glass-card gradient-border relative flex w-full items-stretch overflow-x-auto rounded-2xl"
    >
      <div className="pointer-events-none absolute right-4 top-2 flex items-center gap-1.5">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{
            background: "var(--color-up)",
            opacity: 0.5 + 0.5 * Math.abs(Math.sin(tick / 1.6)),
          }}
          aria-hidden="true"
        />
        <span className="text-[9px] uppercase tracking-[0.2em] text-[var(--color-text-tertiary)]">Live · 1m</span>
      </div>
      {ORDER.map((sym) => (
        <MacroCell key={sym} symbol={sym} data={macro.data?.[sym] ?? null} loading={macro.isLoading} />
      ))}
    </section>
  );
}
