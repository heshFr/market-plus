"use client";

import { useMemo } from "react";
import { trpc } from "@/lib/trpc";

/* ────────────────────────────────────────────────────────────────────────────
   TechnicalPanel — the indicator stack every chartist looks at first.

   Indicators implemented from scratch (no extra deps):
     • RSI (14) — Wilder's smoothing
     • MACD (12, 26, 9) — EMA-based
     • Bollinger Bands (20, 2) — SMA ± 2σ
     • Stochastic (%K 14, %D 3) — fast stochastic
     • VWAP — volume-weighted price (falls back to TWAP when volume absent)
     • Classical & Fibonacci pivot points — yesterday's close + range
     • Auto support / resistance — fractal extrema with merge tolerance

   Reads /prices.history; demo numbers used when DB returns nothing.
   ──────────────────────────────────────────────────────────────────────── */

interface Bar {
  timestamp: Date | string;
  open?: number;
  high?: number;
  low?: number;
  close: number;
  price: number;
  volume?: number;
}

interface TechnicalPanelProps {
  symbol: string;
}

/* ─── Pure math ─── */

function sma(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((s, v) => s + v, 0) / period;
}

function ema(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: number[] = [values[0]!];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i]! * k + out[i - 1]! * (1 - k));
  }
  return out;
}

function stdev(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  const m = slice.reduce((s, v) => s + v, 0) / period;
  const variance = slice.reduce((s, v) => s + (v - m) ** 2, 0) / period;
  return Math.sqrt(variance);
}

function computeRsi(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i]! - closes[i - 1]!;
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  const avgGain = gain / period;
  const avgLoss = loss / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function computeMacd(closes: number[]): { macd: number; signal: number; histogram: number } | null {
  if (closes.length < 35) return null;
  const ema12 = ema(closes, 12);
  const ema26 = ema(closes, 26);
  const macdLine = ema12.map((v, i) => v - ema26[i]!);
  const signal = ema(macdLine.slice(-12), 9);
  const macd = macdLine[macdLine.length - 1]!;
  const sig = signal[signal.length - 1]!;
  return { macd, signal: sig, histogram: macd - sig };
}

function computeBollinger(closes: number[], period = 20): { upper: number; mid: number; lower: number; pctB: number } | null {
  const mid = sma(closes, period);
  const sd = stdev(closes, period);
  if (mid === null || sd === null) return null;
  const upper = mid + 2 * sd;
  const lower = mid - 2 * sd;
  const last = closes[closes.length - 1]!;
  const pctB = (last - lower) / (upper - lower);
  return { upper, mid, lower, pctB };
}

function computeStochastic(bars: Bar[], kPeriod = 14, dPeriod = 3): { k: number; d: number } | null {
  if (bars.length < kPeriod + dPeriod) return null;
  const ks: number[] = [];
  for (let i = bars.length - kPeriod - dPeriod + 1; i < bars.length; i++) {
    const window = bars.slice(Math.max(0, i - kPeriod + 1), i + 1);
    const highs = window.map((b) => b.high ?? b.close);
    const lows = window.map((b) => b.low ?? b.close);
    const hh = Math.max(...highs);
    const ll = Math.min(...lows);
    const close = bars[i]!.close;
    const k = hh === ll ? 50 : ((close - ll) / (hh - ll)) * 100;
    ks.push(k);
  }
  const k = ks[ks.length - 1]!;
  const d = ks.slice(-dPeriod).reduce((s, v) => s + v, 0) / dPeriod;
  return { k, d };
}

function computeVwap(bars: Bar[]): number | null {
  const withVol = bars.filter((b) => b.volume && b.volume > 0);
  if (withVol.length === 0) {
    // Fall back to time-weighted (mean of last 20 closes)
    const lastN = bars.slice(-20).map((b) => b.close);
    if (lastN.length === 0) return null;
    return lastN.reduce((s, v) => s + v, 0) / lastN.length;
  }
  let pv = 0;
  let v = 0;
  for (const b of withVol) {
    const tp = ((b.high ?? b.close) + (b.low ?? b.close) + b.close) / 3;
    pv += tp * b.volume!;
    v += b.volume!;
  }
  return pv / v;
}

function computePivots(yhigh: number, ylow: number, yclose: number) {
  const p = (yhigh + ylow + yclose) / 3;
  return {
    classical: {
      r3: yhigh + 2 * (p - ylow),
      r2: p + (yhigh - ylow),
      r1: 2 * p - ylow,
      p,
      s1: 2 * p - yhigh,
      s2: p - (yhigh - ylow),
      s3: ylow - 2 * (yhigh - p),
    },
    fibonacci: {
      r2: p + 0.618 * (yhigh - ylow),
      r1: p + 0.382 * (yhigh - ylow),
      p,
      s1: p - 0.382 * (yhigh - ylow),
      s2: p - 0.618 * (yhigh - ylow),
    },
  };
}

function autoSupportResistance(closes: number[], lookback = 60, tolerance = 0.012): {
  supports: number[];
  resistances: number[];
} {
  const window = closes.slice(-lookback);
  const last = window[window.length - 1] ?? 0;
  // Find local extrema with 3-bar fractal pattern
  const peaks: number[] = [];
  const troughs: number[] = [];
  for (let i = 2; i < window.length - 2; i++) {
    const a = window[i - 2]!, b = window[i - 1]!, c = window[i]!, d = window[i + 1]!, e = window[i + 2]!;
    if (c > a && c > b && c > d && c > e) peaks.push(c);
    if (c < a && c < b && c < d && c < e) troughs.push(c);
  }
  const merge = (arr: number[]) => {
    const sorted = [...arr].sort((x, y) => x - y);
    const out: number[] = [];
    for (const v of sorted) {
      const same = out.find((u) => Math.abs(u - v) / v < tolerance);
      if (!same) out.push(v);
    }
    return out;
  };
  return {
    supports: merge(troughs).filter((v) => v < last).slice(-3),
    resistances: merge(peaks).filter((v) => v > last).slice(0, 3),
  };
}

/* ─── Demo fallback when DB returns no history ─── */

function makeDemoBars(symbol: string, count = 90): Bar[] {
  const seed = symbol.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const rng = (n: number) => () => {
    n = (n * 9301 + 49297) % 233280;
    return n / 233280;
  };
  const r = rng(seed);
  let p = 1000 + r() * 1000;
  const out: Bar[] = [];
  const start = new Date("2026-02-20T00:00:00.000Z");
  for (let i = 0; i < count; i++) {
    const drift = 0.0006;
    const vol = 0.014;
    p *= 1 + drift + (r() - 0.5) * vol;
    const range = p * (0.005 + r() * 0.012);
    const high = p + range / 2;
    const low = p - range / 2;
    const open = p + (r() - 0.5) * range * 0.5;
    const ts = new Date(start);
    ts.setDate(start.getDate() + i);
    out.push({
      timestamp: ts,
      open,
      high,
      low,
      close: p,
      price: p,
      volume: Math.round(800_000 + r() * 1_200_000),
    });
  }
  return out;
}

/* ─── Component ─── */

export function TechnicalPanel({ symbol }: TechnicalPanelProps) {
  const history = trpc.prices.history.useQuery({ symbol, days: 90 }, { staleTime: 60_000 });

  const { bars, isDemo } = useMemo(() => {
    const rows = (history.data ?? []) as Array<{ timestamp: Date; price: number | string; volume?: number | null }>;
    if (rows.length === 0) {
      return { bars: makeDemoBars(symbol), isDemo: true };
    }
    // The /prices.history returns ordered DESC; reverse for chronological order
    const chronological = [...rows].reverse().map((row) => {
      const close = Number(row.price);
      return {
        timestamp: row.timestamp,
        close,
        price: close,
        volume: row.volume == null ? undefined : Number(row.volume),
      } as Bar;
    });
    return { bars: chronological, isDemo: false };
  }, [history.data, symbol]);

  const closes = bars.map((b) => b.close);
  const last = closes[closes.length - 1] ?? 0;
  const prev = closes[closes.length - 2] ?? last;
  const change = last - prev;
  const changePct = prev ? (change / prev) * 100 : 0;

  const rsi = computeRsi(closes);
  const macd = computeMacd(closes);
  const bb = computeBollinger(closes);
  const stoch = computeStochastic(bars);
  const vwap = computeVwap(bars);
  const yesterday = bars[bars.length - 2];
  const pivots = yesterday
    ? computePivots(yesterday.high ?? yesterday.close, yesterday.low ?? yesterday.close, yesterday.close)
    : null;
  const { supports, resistances } = autoSupportResistance(closes);

  // Composite signal — straightforward weighted score
  const signals: Array<{ name: string; bullish: number; bearish: number; note: string }> = [];
  if (rsi !== null) {
    signals.push({
      name: "RSI",
      bullish: rsi < 30 ? 1 : rsi < 50 ? 0.4 : 0,
      bearish: rsi > 70 ? 1 : rsi > 50 ? 0.4 : 0,
      note: rsi < 30 ? "Oversold" : rsi > 70 ? "Overbought" : rsi < 50 ? "Cooling" : "Heating",
    });
  }
  if (macd) {
    signals.push({
      name: "MACD",
      bullish: macd.histogram > 0 ? 1 : 0,
      bearish: macd.histogram < 0 ? 1 : 0,
      note: macd.histogram > 0 ? "Above signal" : "Below signal",
    });
  }
  if (bb) {
    signals.push({
      name: "Bollinger",
      bullish: bb.pctB < 0.2 ? 1 : 0,
      bearish: bb.pctB > 0.8 ? 1 : 0,
      note: bb.pctB < 0.2 ? "Near lower band" : bb.pctB > 0.8 ? "Near upper band" : "Mid-range",
    });
  }
  if (stoch) {
    signals.push({
      name: "Stochastic",
      bullish: stoch.k < 20 ? 1 : 0,
      bearish: stoch.k > 80 ? 1 : 0,
      note: stoch.k < 20 ? "Oversold" : stoch.k > 80 ? "Overbought" : `${stoch.k.toFixed(0)} / ${stoch.d.toFixed(0)}`,
    });
  }
  const bullScore = signals.reduce((s, x) => s + x.bullish, 0);
  const bearScore = signals.reduce((s, x) => s + x.bearish, 0);
  const verdict =
    bullScore - bearScore >= 1.5 ? { label: "Bullish", color: "var(--color-up)" } :
    bearScore - bullScore >= 1.5 ? { label: "Bearish", color: "var(--color-down)" } :
    { label: "Neutral", color: "var(--color-text-secondary)" };

  return (
    <section className="space-y-5">
      {/* Composite verdict + price */}
      <div className="glass-card gradient-border grid grid-cols-1 gap-5 rounded-2xl p-5 md:grid-cols-[1fr_2fr]">
        <div className="flex flex-col justify-between border-b border-[var(--color-border-subtle)] pb-4 md:border-b-0 md:border-r md:pb-0 md:pr-5">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
                Composite signal
              </p>
              {isDemo ? (
                <span className="rounded-full border border-[var(--color-neutral)]/30 bg-[var(--color-neutral)]/12 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em] text-[var(--color-neutral)]">
                  Demo
                </span>
              ) : null}
            </div>
            <p
              className="mt-2 font-display text-5xl leading-none tracking-[-0.02em]"
              style={{ color: verdict.color }}
            >
              {verdict.label}
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              <span className="font-mono-numbers text-[var(--color-up)]">{bullScore.toFixed(1)}</span>
              {" "}bull{" · "}
              <span className="font-mono-numbers text-[var(--color-down)]">{bearScore.toFixed(1)}</span>
              {" "}bear
            </p>
          </div>
          <div className="mt-4 md:mt-0">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Last</p>
            <p className="font-mono-numbers text-3xl text-[var(--color-text-primary)]">
              ₹{last.toFixed(2)}
            </p>
            <p
              className="font-mono-numbers text-xs"
              style={{ color: change >= 0 ? "var(--color-up)" : "var(--color-down)" }}
            >
              {change >= 0 ? "+" : ""}
              {change.toFixed(2)} ({changePct >= 0 ? "+" : ""}
              {changePct.toFixed(2)}%)
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {signals.map((s) => (
            <SignalChip key={s.name} name={s.name} note={s.note} bullish={s.bullish} bearish={s.bearish} />
          ))}
        </div>
      </div>

      {/* Indicators grid */}
      <div className="grid gap-4 md:grid-cols-2">
        <RsiTile value={rsi} />
        <MacdTile value={macd} />
        <BollingerTile value={bb} last={last} />
        <StochasticTile value={stoch} />
        <VwapTile value={vwap} last={last} />
        <SrTile supports={supports} resistances={resistances} last={last} />
      </div>

      {/* Pivots */}
      {pivots ? <PivotsTile pivots={pivots} last={last} /> : null}
    </section>
  );
}

/* ─── Sub-tiles ─── */

function SignalChip({ name, note, bullish, bearish }: { name: string; note: string; bullish: number; bearish: number }) {
  const accent = bullish > bearish ? "var(--color-up)" : bearish > bullish ? "var(--color-down)" : "var(--color-text-secondary)";
  return (
    <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/55 p-3">
      <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">{name}</p>
      <p className="mt-1 font-display text-sm" style={{ color: accent }}>
        {note}
      </p>
    </div>
  );
}

function RsiTile({ value }: { value: number | null }) {
  if (value === null) return <Placeholder label="RSI (14)" />;
  const overbought = value > 70;
  const oversold = value < 30;
  return (
    <Tile label="RSI (14)" sub={overbought ? "Overbought" : oversold ? "Oversold" : "Neutral"}>
      <div className="mt-3">
        <p
          className="font-mono-numbers text-5xl leading-none"
          style={{ color: overbought ? "var(--color-down)" : oversold ? "var(--color-up)" : "var(--color-text-primary)" }}
        >
          {value.toFixed(1)}
        </p>
        <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-[var(--color-canvas)]">
          <div className="absolute inset-y-0 left-0 w-[30%] bg-[var(--color-up)]/15" />
          <div className="absolute inset-y-0 right-0 w-[30%] bg-[var(--color-down)]/15" />
          <div
            className="absolute inset-y-0 w-1 rounded-full bg-[var(--color-text-primary)]"
            style={{ left: `${value}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between font-mono-numbers text-[10px] text-[var(--color-text-tertiary)]">
          <span>0</span>
          <span style={{ color: "var(--color-up)" }}>30 oversold</span>
          <span style={{ color: "var(--color-down)" }}>70 overbought</span>
          <span>100</span>
        </div>
      </div>
    </Tile>
  );
}

function MacdTile({ value }: { value: { macd: number; signal: number; histogram: number } | null }) {
  if (!value) return <Placeholder label="MACD (12, 26, 9)" />;
  const bullish = value.histogram > 0;
  return (
    <Tile label="MACD (12, 26, 9)" sub={bullish ? "Above signal" : "Below signal"}>
      <div className="mt-3 grid grid-cols-3 gap-3 font-mono-numbers">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">MACD</p>
          <p className="mt-1 text-xl text-[var(--color-text-primary)]">{value.macd.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">Signal</p>
          <p className="mt-1 text-xl text-[var(--color-text-primary)]">{value.signal.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">Hist</p>
          <p
            className="mt-1 text-xl"
            style={{ color: bullish ? "var(--color-up)" : "var(--color-down)" }}
          >
            {value.histogram > 0 ? "+" : ""}
            {value.histogram.toFixed(2)}
          </p>
        </div>
      </div>
    </Tile>
  );
}

function BollingerTile({ value, last }: { value: { upper: number; mid: number; lower: number; pctB: number } | null; last: number }) {
  if (!value) return <Placeholder label="Bollinger Bands (20, 2)" />;
  return (
    <Tile label="Bollinger (20, 2)" sub={`${(value.pctB * 100).toFixed(0)}% of band`}>
      <div className="mt-3 grid grid-cols-3 gap-2 font-mono-numbers text-center">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-down)]">Upper</p>
          <p className="mt-1 text-base">{value.upper.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-secondary)]">Mid</p>
          <p className="mt-1 text-base">{value.mid.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-up)]">Lower</p>
          <p className="mt-1 text-base">{value.lower.toFixed(2)}</p>
        </div>
      </div>
      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-[var(--color-canvas)]">
        <div
          className="absolute inset-y-0 w-1 rounded-full bg-[var(--color-text-primary)]"
          style={{ left: `${Math.max(0, Math.min(1, value.pctB)) * 100}%` }}
        />
      </div>
      <p className="mt-1 text-center font-mono-numbers text-[10px] text-[var(--color-text-tertiary)]">
        Last ₹{last.toFixed(2)} · %B {(value.pctB * 100).toFixed(0)}
      </p>
    </Tile>
  );
}

function StochasticTile({ value }: { value: { k: number; d: number } | null }) {
  if (!value) return <Placeholder label="Stochastic (14, 3)" />;
  return (
    <Tile label="Stochastic (14, 3)" sub={value.k > 80 ? "Overbought" : value.k < 20 ? "Oversold" : "Mid-range"}>
      <div className="mt-3 grid grid-cols-2 gap-3 font-mono-numbers">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">%K</p>
          <p
            className="mt-1 text-2xl"
            style={{ color: value.k > 80 ? "var(--color-down)" : value.k < 20 ? "var(--color-up)" : "var(--color-text-primary)" }}
          >
            {value.k.toFixed(1)}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">%D</p>
          <p
            className="mt-1 text-2xl"
            style={{ color: value.d > 80 ? "var(--color-down)" : value.d < 20 ? "var(--color-up)" : "var(--color-text-primary)" }}
          >
            {value.d.toFixed(1)}
          </p>
        </div>
      </div>
    </Tile>
  );
}

function VwapTile({ value, last }: { value: number | null; last: number }) {
  if (value === null) return <Placeholder label="VWAP" />;
  const aboveVwap = last > value;
  return (
    <Tile label="VWAP" sub={aboveVwap ? "Price above VWAP" : "Price below VWAP"}>
      <div className="mt-3 grid grid-cols-2 gap-3 font-mono-numbers">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">VWAP</p>
          <p className="mt-1 text-xl text-[var(--color-text-primary)]">₹{value.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">Δ vs price</p>
          <p
            className="mt-1 text-xl"
            style={{ color: aboveVwap ? "var(--color-up)" : "var(--color-down)" }}
          >
            {aboveVwap ? "+" : ""}
            {(((last - value) / value) * 100).toFixed(2)}%
          </p>
        </div>
      </div>
    </Tile>
  );
}

function SrTile({ supports, resistances, last }: { supports: number[]; resistances: number[]; last: number }) {
  return (
    <Tile label="Support / Resistance" sub="Auto-detected fractals · 60d">
      <div className="mt-3 grid grid-cols-2 gap-3 font-mono-numbers">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-down)]">Resistance</p>
          <ul className="mt-1 space-y-0.5">
            {resistances.length === 0 ? <li className="text-[var(--color-text-tertiary)]">—</li> : null}
            {resistances.map((v) => (
              <li key={v} className="text-sm text-[var(--color-text-primary)]">
                ₹{v.toFixed(2)}
                <span className="ml-1.5 text-[10px] text-[var(--color-text-tertiary)]">
                  +{(((v - last) / last) * 100).toFixed(2)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-up)]">Support</p>
          <ul className="mt-1 space-y-0.5">
            {supports.length === 0 ? <li className="text-[var(--color-text-tertiary)]">—</li> : null}
            {supports.map((v) => (
              <li key={v} className="text-sm text-[var(--color-text-primary)]">
                ₹{v.toFixed(2)}
                <span className="ml-1.5 text-[10px] text-[var(--color-text-tertiary)]">
                  {(((v - last) / last) * 100).toFixed(2)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Tile>
  );
}

function PivotsTile({
  pivots,
  last,
}: {
  pivots: { classical: { r3: number; r2: number; r1: number; p: number; s1: number; s2: number; s3: number }; fibonacci: { r2: number; r1: number; p: number; s1: number; s2: number } };
  last: number;
}) {
  return (
    <div className="glass-card gradient-border rounded-2xl p-5">
      <header className="border-b border-[var(--color-border-subtle)] pb-3">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
          Pivot points · classical + fibonacci
        </p>
        <p className="mt-1 font-display text-xl text-[var(--color-text-primary)]">
          Day levels from yesterday's H · L · C
        </p>
      </header>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)] mb-2">Classical</p>
          <PivotRow label="R3" value={pivots.classical.r3} last={last} accent="var(--color-down)" />
          <PivotRow label="R2" value={pivots.classical.r2} last={last} accent="var(--color-down)" />
          <PivotRow label="R1" value={pivots.classical.r1} last={last} accent="var(--color-down)" />
          <PivotRow label="P"  value={pivots.classical.p}  last={last} accent="var(--color-neutral)" bold />
          <PivotRow label="S1" value={pivots.classical.s1} last={last} accent="var(--color-up)" />
          <PivotRow label="S2" value={pivots.classical.s2} last={last} accent="var(--color-up)" />
          <PivotRow label="S3" value={pivots.classical.s3} last={last} accent="var(--color-up)" />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)] mb-2">Fibonacci</p>
          <PivotRow label="R2" value={pivots.fibonacci.r2} last={last} accent="var(--color-down)" />
          <PivotRow label="R1" value={pivots.fibonacci.r1} last={last} accent="var(--color-down)" />
          <PivotRow label="P"  value={pivots.fibonacci.p}  last={last} accent="var(--color-neutral)" bold />
          <PivotRow label="S1" value={pivots.fibonacci.s1} last={last} accent="var(--color-up)" />
          <PivotRow label="S2" value={pivots.fibonacci.s2} last={last} accent="var(--color-up)" />
        </div>
      </div>
    </div>
  );
}

function PivotRow({ label, value, last, accent, bold }: { label: string; value: number; last: number; accent: string; bold?: boolean }) {
  const distance = ((value - last) / last) * 100;
  return (
    <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)]/50 py-1.5 last:border-b-0">
      <span className="font-mono-numbers text-[10px] uppercase tracking-[0.18em]" style={{ color: accent }}>
        {label}
      </span>
      <span className={`font-mono-numbers text-sm ${bold ? "font-semibold" : ""} text-[var(--color-text-primary)]`}>
        ₹{value.toFixed(2)}
      </span>
      <span
        className="font-mono-numbers text-[10px]"
        style={{ color: distance > 0 ? "var(--color-down)" : "var(--color-up)" }}
      >
        {distance > 0 ? "+" : ""}
        {distance.toFixed(2)}%
      </span>
    </div>
  );
}

function Tile({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="glass-card gradient-border rounded-2xl p-5">
      <div className="flex items-baseline justify-between">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">{label}</p>
        {sub ? (
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)]">{sub}</p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Placeholder({ label }: { label: string }) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">{label}</p>
      <p className="mt-2 text-sm text-[var(--color-text-tertiary)]">Insufficient bars yet.</p>
    </div>
  );
}
