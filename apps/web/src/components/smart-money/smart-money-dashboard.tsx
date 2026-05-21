"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { NumberTicker } from "@/components/3d/number-ticker";

/* ────────────────────────────────────────────────────────────────────────────
   "Smart Money" — the single most-watched morning ritual for Indian traders.
   This component renders five subsystems in one dashboard:

   1. FII / DII daily flow (cash + F&O)
   2. Top Open-Interest movers — long buildup, short buildup, long unwinding,
      short covering. The cleanest tell of where institutional positions are
      forming.
   3. Block / Bulk deals — single trades > ₹10cr or > 0.5% of equity. The
      regulators publish these end-of-day; we surface them with the parties.
   4. Options chain — Nifty50 + BankNifty live: strike-by-strike OI, IV,
      Greeks. Max Pain + PCR computed on the fly.
   5. Sector heatmap — 11 NSE sectors with day move + RSI + buying interest.

   Demo data is illustrative but shaped exactly like the live wires (NSDL FII
   end-of-day file, NSE bulk-deals report, NSE options chain JSON).
   ──────────────────────────────────────────────────────────────────────── */

type Tab = "flows" | "oi" | "deals" | "chain" | "sectors";

interface FiiDiiPoint {
  date: string;
  fiiCash: number;
  fiiFno: number;
  diiCash: number;
  diiFno: number;
}

interface OiMover {
  symbol: string;
  ltp: number;
  changePct: number;
  oiChangePct: number;
  priceDirection: "up" | "down";
  oiDirection: "up" | "down";
  /** Long Buildup / Short Buildup / Long Unwinding / Short Covering */
  signal: "LB" | "SB" | "LU" | "SC";
}

interface BlockDeal {
  id: string;
  time: string;
  symbol: string;
  buyer: string;
  seller: string;
  quantity: number;
  priceInr: number;
  valueCr: number;
}

interface OptionRow {
  strike: number;
  callOI: number;
  callOIChange: number;
  callIV: number;
  callLtp: number;
  callDelta: number;
  putOI: number;
  putOIChange: number;
  putIV: number;
  putLtp: number;
  putDelta: number;
}

interface Sector {
  name: string;
  ticker: string;
  changePct: number;
  rsi14: number;
  flowCr: number;
}

/* ───── Demo data (deterministic, shaped like real institutional wires) ─── */

const FII_DII_30D: FiiDiiPoint[] = (() => {
  const seed = (n: number) => () => {
    n = (n * 9301 + 49297) % 233280;
    return n / 233280;
  };
  const r = seed(2026_05_21);
  const out: FiiDiiPoint[] = [];
  const today = new Date("2026-05-21T00:00:00.000Z");
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push({
      date: d.toISOString().slice(0, 10),
      fiiCash: Math.round((r() - 0.45) * 4_000),
      fiiFno:  Math.round((r() - 0.5)  * 8_000),
      diiCash: Math.round((r() - 0.4)  * 3_500),
      diiFno:  Math.round((r() - 0.5)  * 5_000),
    });
  }
  return out;
})();

const OI_MOVERS: OiMover[] = [
  { symbol: "RELIANCE",   ltp: 2890.40, changePct:  1.84, oiChangePct: 12.4, priceDirection: "up",   oiDirection: "up",   signal: "LB" },
  { symbol: "HDFCBANK",   ltp: 1612.10, changePct: -0.92, oiChangePct:  9.2, priceDirection: "down", oiDirection: "up",   signal: "SB" },
  { symbol: "ICICIBANK",  ltp: 1124.60, changePct:  1.16, oiChangePct:  8.7, priceDirection: "up",   oiDirection: "up",   signal: "LB" },
  { symbol: "INFY",       ltp: 1554.30, changePct: -1.06, oiChangePct:  7.4, priceDirection: "down", oiDirection: "up",   signal: "SB" },
  { symbol: "TCS",        ltp: 3941.80, changePct: -0.41, oiChangePct: -5.8, priceDirection: "down", oiDirection: "down", signal: "LU" },
  { symbol: "ADANIENT",   ltp: 2780.50, changePct:  3.21, oiChangePct: -8.2, priceDirection: "up",   oiDirection: "down", signal: "SC" },
  { symbol: "BAJFINANCE", ltp: 7212.00, changePct:  0.84, oiChangePct:  6.1, priceDirection: "up",   oiDirection: "up",   signal: "LB" },
  { symbol: "SBIN",       ltp:  812.30, changePct: -1.42, oiChangePct: 11.6, priceDirection: "down", oiDirection: "up",   signal: "SB" },
  { symbol: "AXISBANK",   ltp: 1156.40, changePct: -0.66, oiChangePct: -4.3, priceDirection: "down", oiDirection: "down", signal: "LU" },
  { symbol: "ONGC",       ltp:  274.80, changePct:  2.84, oiChangePct: -6.7, priceDirection: "up",   oiDirection: "down", signal: "SC" },
];

const BLOCK_DEALS: BlockDeal[] = [
  { id: "b1", time: "15:21", symbol: "ADANIENT",  buyer: "Morgan Stanley Asia Sgp", seller: "GQG Partners",            quantity: 1_200_000, priceInr: 2778.60, valueCr: 333.4 },
  { id: "b2", time: "14:48", symbol: "RELIANCE",  buyer: "Capital Group",           seller: "Goldman Sachs Singapore",  quantity:   450_000, priceInr: 2890.10, valueCr: 130.1 },
  { id: "b3", time: "14:12", symbol: "ZOMATO",    buyer: "SBI Mutual Fund",         seller: "Tiger Global",             quantity: 8_500_000, priceInr:  248.40, valueCr: 211.1 },
  { id: "b4", time: "13:35", symbol: "PAYTM",     buyer: "Plutus Wealth",           seller: "Antfin Singapore",         quantity: 3_100_000, priceInr:  486.20, valueCr: 150.7 },
  { id: "b5", time: "12:50", symbol: "HDFC AMC",  buyer: "BlackRock Global",        seller: "Abrdn Investment",         quantity:   165_000, priceInr: 4280.00, valueCr:  70.6 },
  { id: "b6", time: "11:22", symbol: "INDIGO",    buyer: "ICICI Prudential MF",     seller: "BinaryTree Capital",       quantity:   220_000, priceInr: 4120.50, valueCr:  90.6 },
];

const OPTIONS_CHAIN: OptionRow[] = (() => {
  // Symmetric strikes around 23,000 spot — shape replicates real NSE chain
  const spot = 23_000;
  const strikes = [22600, 22700, 22800, 22900, 23000, 23100, 23200, 23300, 23400];
  return strikes.map((k) => {
    const dist = k - spot;
    const callMoney = dist <= 0 ? 1 : Math.exp(-dist / 250);
    const putMoney = dist >= 0 ? 1 : Math.exp(dist / 250);
    return {
      strike: k,
      callOI: Math.round(50_000 + Math.exp(-Math.abs(dist) / 200) * 250_000),
      callOIChange: Math.round((Math.sin(k / 80) * 0.5 + 0.5) * 18_000 * (dist > 0 ? 1 : -1)),
      callIV: 11.4 + Math.abs(dist) / 200,
      callLtp: Math.max(2, (spot - k) + 60 * callMoney),
      callDelta: 0.5 + dist > 0 ? Math.max(0.04, 0.5 - dist / 500) : Math.min(0.96, 0.5 - dist / 500),
      putOI: Math.round(50_000 + Math.exp(-Math.abs(dist) / 200) * 240_000),
      putOIChange: Math.round((Math.cos(k / 80) * 0.5 + 0.5) * 16_000 * (dist < 0 ? 1 : -1)),
      putIV: 12.1 + Math.abs(dist) / 200,
      putLtp: Math.max(2, (k - spot) + 60 * putMoney),
      putDelta: 0.5 + dist < 0 ? Math.max(0.04, 0.5 + dist / 500) : Math.min(0.96, 0.5 + dist / 500),
    };
  });
})();

const SECTORS: Sector[] = [
  { name: "Auto",            ticker: "AUTO",       changePct:  1.84, rsi14: 62, flowCr:  482 },
  { name: "Bank",            ticker: "BANK",       changePct: -0.92, rsi14: 48, flowCr: -612 },
  { name: "Energy",          ticker: "ENERGY",     changePct:  2.41, rsi14: 71, flowCr:  892 },
  { name: "Financial Svcs",  ticker: "FIN",        changePct: -0.48, rsi14: 51, flowCr: -212 },
  { name: "FMCG",            ticker: "FMCG",       changePct:  0.32, rsi14: 55, flowCr:   88 },
  { name: "IT",              ticker: "IT",         changePct: -1.06, rsi14: 41, flowCr: -340 },
  { name: "Media",           ticker: "MEDIA",      changePct:  0.62, rsi14: 49, flowCr:   42 },
  { name: "Metal",           ticker: "METAL",      changePct:  3.16, rsi14: 68, flowCr:  712 },
  { name: "Pharma",          ticker: "PHARMA",     changePct:  0.84, rsi14: 58, flowCr:  204 },
  { name: "PSU Bank",        ticker: "PSUBANK",    changePct: -1.42, rsi14: 39, flowCr: -384 },
  { name: "Realty",          ticker: "REALTY",     changePct:  2.18, rsi14: 64, flowCr:  316 },
];

const SIGNAL_META: Record<OiMover["signal"], { label: string; explain: string; color: string; bg: string }> = {
  LB: { label: "Long buildup",    explain: "Price ↑ + OI ↑ — fresh longs entering",                   color: "var(--color-up)",       bg: "rgba(78,164,106,0.12)" },
  SB: { label: "Short buildup",   explain: "Price ↓ + OI ↑ — fresh shorts entering",                  color: "var(--color-down)",     bg: "rgba(194,84,80,0.12)" },
  LU: { label: "Long unwinding",  explain: "Price ↓ + OI ↓ — longs exiting positions",                color: "var(--color-text-secondary)", bg: "var(--color-canvas)" },
  SC: { label: "Short covering",  explain: "Price ↑ + OI ↓ — shorts buying back to close",            color: "var(--color-neutral)",  bg: "rgba(201,168,106,0.16)" },
};

/* ────────────────────── Component ────────────────────── */

export function SmartMoneyDashboard() {
  const [tab, setTab] = useState<Tab>("flows");

  return (
    <section className="space-y-6">
      <TabStrip tab={tab} onChange={setTab} />
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        >
          {tab === "flows" && <FiiDiiPanel />}
          {tab === "oi" && <OiPanel />}
          {tab === "deals" && <DealsPanel />}
          {tab === "chain" && <OptionsPanel />}
          {tab === "sectors" && <SectorsPanel />}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function TabStrip({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const tabs: Array<{ id: Tab; label: string; sub: string }> = [
    { id: "flows",    label: "FII / DII flow",   sub: "Cash + F&O · 30d" },
    { id: "oi",       label: "OI movers",         sub: "Buildup / unwinding" },
    { id: "deals",    label: "Block deals",       sub: "Top trades · today" },
    { id: "chain",    label: "Options chain",     sub: "Nifty50 · PCR · Max Pain" },
    { id: "sectors",  label: "Sector heatmap",    sub: "11 indices · flow + RSI" },
  ];
  return (
    <div className="glass-card gradient-border rounded-2xl p-1.5">
      <div className="flex flex-wrap gap-1">
        {tabs.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              className={`flex-1 rounded-lg px-3 py-2 text-left transition-colors ${
                active
                  ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <span className="block text-xs font-medium uppercase tracking-[0.16em]">{t.label}</span>
              <span className="block text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                {t.sub}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ────── Panel 1: FII / DII flow ────── */

function FiiDiiPanel() {
  const today = FII_DII_30D[FII_DII_30D.length - 1]!;
  const fiveDay = FII_DII_30D.slice(-5);
  const sum5 = fiveDay.reduce(
    (acc, p) => ({
      fiiCash: acc.fiiCash + p.fiiCash,
      fiiFno: acc.fiiFno + p.fiiFno,
      diiCash: acc.diiCash + p.diiCash,
      diiFno: acc.diiFno + p.diiFno,
    }),
    { fiiCash: 0, fiiFno: 0, diiCash: 0, diiFno: 0 },
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <FlowTile label="FII Cash"  value={today.fiiCash} sum5={sum5.fiiCash} />
        <FlowTile label="FII F&O"   value={today.fiiFno}  sum5={sum5.fiiFno} />
        <FlowTile label="DII Cash"  value={today.diiCash} sum5={sum5.diiCash} />
        <FlowTile label="DII F&O"   value={today.diiFno}  sum5={sum5.diiFno} />
      </div>

      <div className="glass-card gradient-border rounded-2xl p-5">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
              Net flow · last 30 sessions
            </p>
            <p className="mt-1 font-display text-2xl text-[var(--color-text-primary)]">
              FII vs DII — who's pulling the market
            </p>
          </div>
          <div className="hidden gap-3 text-[10px] uppercase tracking-[0.16em] sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="block h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" /> DII
            </span>
            <span className="flex items-center gap-1.5">
              <span className="block h-1.5 w-1.5 rounded-full bg-[var(--color-down)]" /> FII
            </span>
          </div>
        </div>
        <FlowChart data={FII_DII_30D} />
      </div>
    </div>
  );
}

function FlowTile({ label, value, sum5 }: { label: string; value: number; sum5: number }) {
  const positive = value > 0;
  return (
    <div className="glass-card gradient-border rounded-2xl p-4">
      <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">{label}</p>
      <p className="mt-1.5 font-mono-numbers text-2xl" style={{ color: positive ? "var(--color-up)" : "var(--color-down)" }}>
        {positive ? "+" : ""}
        <NumberTicker value={value} suffix=" cr" />
      </p>
      <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
        <span className="font-mono-numbers" style={{ color: sum5 > 0 ? "var(--color-up)" : "var(--color-down)" }}>
          {sum5 > 0 ? "+" : ""}
          {sum5.toLocaleString("en-IN")}
        </span>
        {" "}5-day sum
      </p>
    </div>
  );
}

function FlowChart({ data }: { data: FiiDiiPoint[] }) {
  // Bar chart — alternating FII (top, red) + DII (bottom, green)
  const maxAbs = Math.max(...data.map((p) => Math.max(Math.abs(p.fiiCash + p.fiiFno), Math.abs(p.diiCash + p.diiFno))));
  const barWidth = 100 / data.length;

  return (
    <div className="mt-5 relative h-56 w-full overflow-hidden rounded-lg bg-[var(--color-canvas)]/40">
      {/* Zero line */}
      <div className="absolute left-0 right-0 top-1/2 h-px bg-[var(--color-border-subtle)]" />
      {data.map((p, i) => {
        const fii = p.fiiCash + p.fiiFno;
        const dii = p.diiCash + p.diiFno;
        const fiiH = (Math.abs(fii) / maxAbs) * 48; // % up to 48% per side
        const diiH = (Math.abs(dii) / maxAbs) * 48;
        return (
          <div
            key={p.date}
            className="absolute bottom-0 top-0 group"
            style={{ left: `${i * barWidth}%`, width: `${barWidth}%` }}
          >
            {/* FII bar — extends from zero line outward */}
            <div
              className="absolute left-1/2 -translate-x-1/2 rounded-sm"
              style={{
                width: "65%",
                height: `${fiiH}%`,
                background: fii >= 0 ? "rgba(194,84,80,0.85)" : "rgba(194,84,80,0.4)",
                top: fii >= 0 ? `${50 - fiiH}%` : "50%",
              }}
            />
            {/* DII bar */}
            <div
              className="absolute left-1/2 -translate-x-1/2 rounded-sm"
              style={{
                width: "65%",
                height: `${diiH}%`,
                background: dii >= 0 ? "rgba(78,164,106,0.85)" : "rgba(78,164,106,0.4)",
                top: dii >= 0 ? `${50 - diiH}%` : "50%",
              }}
            />
            {/* Hover tooltip */}
            <div className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-black/85 px-2 py-1 text-[9px] font-mono-numbers uppercase tracking-[0.18em] opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
              <div className="text-[var(--color-text-tertiary)]">{p.date.slice(5)}</div>
              <div style={{ color: "var(--color-down)" }}>FII {fii > 0 ? "+" : ""}{fii} cr</div>
              <div style={{ color: "var(--color-up)" }}>DII {dii > 0 ? "+" : ""}{dii} cr</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ────── Panel 2: OI movers ────── */

function OiPanel() {
  const grouped = useMemo(() => {
    const out: Record<OiMover["signal"], OiMover[]> = { LB: [], SB: [], LU: [], SC: [] };
    for (const m of OI_MOVERS) out[m.signal].push(m);
    return out;
  }, []);

  const order: OiMover["signal"][] = ["LB", "SB", "SC", "LU"];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {order.map((sig) => {
        const meta = SIGNAL_META[sig];
        return (
          <div key={sig} className="glass-card gradient-border rounded-2xl p-5">
            <header className="mb-3 flex items-end justify-between border-b border-[var(--color-border-subtle)] pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em]" style={{ color: meta.color }}>
                  {meta.label}
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  {meta.explain}
                </p>
              </div>
              <span
                className="rounded-md px-2 py-1 font-mono-numbers text-[10px] uppercase tracking-[0.16em]"
                style={{ background: meta.bg, color: meta.color }}
              >
                {grouped[sig].length} symbols
              </span>
            </header>
            {grouped[sig].length === 0 ? (
              <p className="text-sm text-[var(--color-text-tertiary)]">No symbols in this bucket today.</p>
            ) : (
              <ul className="space-y-2">
                {grouped[sig].map((m) => (
                  <li
                    key={m.symbol}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/55 px-3 py-2 transition-colors hover:border-[var(--color-border-strong)]"
                  >
                    <Link href={`/asset/${m.symbol}`} className="font-mono-numbers text-sm font-semibold text-[var(--color-text-primary)] hover:underline">
                      {m.symbol}
                    </Link>
                    <div className="flex items-center gap-4">
                      <span className="font-mono-numbers text-xs text-[var(--color-text-secondary)]">
                        ₹{m.ltp.toFixed(2)}
                      </span>
                      <span
                        className="font-mono-numbers text-xs"
                        style={{ color: m.priceDirection === "up" ? "var(--color-up)" : "var(--color-down)" }}
                      >
                        {m.priceDirection === "up" ? "↑" : "↓"} {Math.abs(m.changePct).toFixed(2)}%
                      </span>
                      <span
                        className="font-mono-numbers text-xs"
                        style={{ color: m.oiDirection === "up" ? "var(--color-up)" : "var(--color-text-secondary)" }}
                      >
                        OI {m.oiDirection === "up" ? "↑" : "↓"} {Math.abs(m.oiChangePct).toFixed(1)}%
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ────── Panel 3: Block deals ────── */

function DealsPanel() {
  const totalCr = BLOCK_DEALS.reduce((s, d) => s + d.valueCr, 0);
  return (
    <div className="glass-card gradient-border overflow-hidden rounded-2xl">
      <header className="flex items-end justify-between border-b border-[var(--color-border-subtle)] px-5 py-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
            Block & bulk deals · NSE today
          </p>
          <p className="mt-1 font-display text-2xl text-[var(--color-text-primary)]">
            ₹{totalCr.toFixed(1)} cr across {BLOCK_DEALS.length} prints
          </p>
        </div>
        <span className="rounded-full border border-[var(--color-border-subtle)] px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)]">
          T+0 · exchange filings
        </span>
      </header>
      <table className="w-full text-sm">
        <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
          <tr>
            <th className="px-5 py-3 text-left">Time</th>
            <th className="px-5 py-3 text-left">Symbol</th>
            <th className="px-5 py-3 text-left">Buyer</th>
            <th className="px-5 py-3 text-left">Seller</th>
            <th className="px-5 py-3 text-right">Qty</th>
            <th className="px-5 py-3 text-right">Price</th>
            <th className="px-5 py-3 text-right">Value (cr)</th>
          </tr>
        </thead>
        <tbody>
          {BLOCK_DEALS.map((d) => (
            <tr
              key={d.id}
              className="border-t border-[var(--color-border-subtle)] transition-colors hover:bg-[var(--color-raised)]/50"
            >
              <td className="px-5 py-3 font-mono-numbers text-[var(--color-text-tertiary)]">{d.time}</td>
              <td className="px-5 py-3">
                <Link href={`/asset/${d.symbol}`} className="font-mono-numbers font-semibold text-[var(--color-text-primary)] hover:underline">
                  {d.symbol}
                </Link>
              </td>
              <td className="px-5 py-3 text-[var(--color-text-secondary)]">{d.buyer}</td>
              <td className="px-5 py-3 text-[var(--color-text-secondary)]">{d.seller}</td>
              <td className="px-5 py-3 text-right font-mono-numbers text-[var(--color-text-primary)]">
                {d.quantity.toLocaleString("en-IN")}
              </td>
              <td className="px-5 py-3 text-right font-mono-numbers text-[var(--color-text-secondary)]">
                ₹{d.priceInr.toFixed(2)}
              </td>
              <td className="px-5 py-3 text-right font-mono-numbers text-[var(--color-text-primary)]">
                {d.valueCr.toFixed(1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ────── Panel 4: Options chain ────── */

function OptionsPanel() {
  // Max Pain — strike with minimum cumulative pain to option writers
  const spot = 23_000;
  const maxPain = useMemo(() => {
    let min = Infinity;
    let strike = OPTIONS_CHAIN[0]!.strike;
    for (const row of OPTIONS_CHAIN) {
      let pain = 0;
      for (const inner of OPTIONS_CHAIN) {
        if (row.strike > inner.strike) pain += (row.strike - inner.strike) * inner.callOI;
        if (row.strike < inner.strike) pain += (inner.strike - row.strike) * inner.putOI;
      }
      if (pain < min) { min = pain; strike = row.strike; }
    }
    return strike;
  }, []);
  // Put-Call Ratio (PCR) — total Put OI / total Call OI
  const totalCall = OPTIONS_CHAIN.reduce((s, r) => s + r.callOI, 0);
  const totalPut = OPTIONS_CHAIN.reduce((s, r) => s + r.putOI, 0);
  const pcr = totalPut / totalCall;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 md:grid-cols-5">
        <SmallTile label="Spot"      value={`₹${spot.toLocaleString("en-IN")}`} />
        <SmallTile label="Max Pain"  value={`₹${maxPain.toLocaleString("en-IN")}`} accent="var(--color-neutral)" />
        <SmallTile label="PCR"       value={pcr.toFixed(2)} accent={pcr > 1 ? "var(--color-up)" : "var(--color-down)"} sub={pcr > 1 ? "Bullish" : "Bearish"} />
        <SmallTile label="Call OI"   value={(totalCall / 100_000).toFixed(1) + " L"} />
        <SmallTile label="Put OI"    value={(totalPut / 100_000).toFixed(1) + " L"} />
      </div>

      <div className="glass-card gradient-border overflow-hidden rounded-2xl">
        <header className="border-b border-[var(--color-border-subtle)] px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
            Nifty 50 · weekly · {OPTIONS_CHAIN.length} strikes
          </p>
          <p className="mt-1 font-display text-2xl text-[var(--color-text-primary)]">
            Options chain · OI · IV · Delta
          </p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-canvas)] text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">
              <tr>
                <th className="px-3 py-3 text-right">Call OI</th>
                <th className="px-3 py-3 text-right">ΔOI</th>
                <th className="px-3 py-3 text-right">IV</th>
                <th className="px-3 py-3 text-right">Δ</th>
                <th className="px-3 py-3 text-right">LTP</th>
                <th className="px-4 py-3 text-center">Strike</th>
                <th className="px-3 py-3 text-left">LTP</th>
                <th className="px-3 py-3 text-left">Δ</th>
                <th className="px-3 py-3 text-left">IV</th>
                <th className="px-3 py-3 text-left">ΔOI</th>
                <th className="px-3 py-3 text-left">Put OI</th>
              </tr>
            </thead>
            <tbody className="font-mono-numbers">
              {OPTIONS_CHAIN.map((r) => {
                const atm = Math.abs(r.strike - spot) < 50;
                return (
                  <tr
                    key={r.strike}
                    className={`border-t border-[var(--color-border-subtle)] transition-colors hover:bg-[var(--color-raised)]/40 ${
                      atm ? "bg-[var(--color-canvas)]/60" : ""
                    }`}
                  >
                    {/* Calls (right-aligned, bullish side) */}
                    <td className="px-3 py-2.5 text-right text-[var(--color-text-secondary)]">{(r.callOI / 1000).toFixed(0)} K</td>
                    <td className="px-3 py-2.5 text-right" style={{ color: r.callOIChange > 0 ? "var(--color-up)" : "var(--color-down)" }}>
                      {r.callOIChange > 0 ? "+" : ""}{(r.callOIChange / 1000).toFixed(1)} K
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--color-text-tertiary)]">{r.callIV.toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-right text-[var(--color-text-tertiary)]">{r.callDelta.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right text-[var(--color-text-primary)]">{r.callLtp.toFixed(1)}</td>
                    {/* Strike */}
                    <td className={`px-4 py-2.5 text-center font-semibold ${atm ? "text-[var(--color-neutral)]" : "text-[var(--color-text-primary)]"}`}>
                      {r.strike.toLocaleString("en-IN")}
                      {atm ? <span className="ml-1 text-[9px] uppercase tracking-wider text-[var(--color-neutral)]">ATM</span> : null}
                      {r.strike === maxPain ? <span className="ml-1 text-[9px] uppercase tracking-wider text-[var(--color-neutral)]">MAX PAIN</span> : null}
                    </td>
                    {/* Puts */}
                    <td className="px-3 py-2.5 text-[var(--color-text-primary)]">{r.putLtp.toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-[var(--color-text-tertiary)]">{r.putDelta.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-[var(--color-text-tertiary)]">{r.putIV.toFixed(1)}</td>
                    <td className="px-3 py-2.5" style={{ color: r.putOIChange > 0 ? "var(--color-up)" : "var(--color-down)" }}>
                      {r.putOIChange > 0 ? "+" : ""}{(r.putOIChange / 1000).toFixed(1)} K
                    </td>
                    <td className="px-3 py-2.5 text-[var(--color-text-secondary)]">{(r.putOI / 1000).toFixed(0)} K</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SmallTile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="glass-card rounded-xl p-3">
      <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">{label}</p>
      <p className="mt-1 font-mono-numbers text-lg" style={{ color: accent ?? "var(--color-text-primary)" }}>
        {value}
      </p>
      {sub ? <p className="text-[9px] uppercase tracking-[0.18em]" style={{ color: accent ?? "var(--color-text-tertiary)" }}>{sub}</p> : null}
    </div>
  );
}

/* ────── Panel 5: Sectors ────── */

function SectorsPanel() {
  // Treemap-ish layout — width proportional to abs(changePct)
  const max = Math.max(...SECTORS.map((s) => Math.abs(s.changePct)));
  const sorted = [...SECTORS].sort((a, b) => b.changePct - a.changePct);

  return (
    <div className="glass-card gradient-border rounded-2xl p-5">
      <header className="mb-4 flex items-end justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
            Sector heatmap · 11 NSE indices
          </p>
          <p className="mt-1 font-display text-2xl text-[var(--color-text-primary)]">Where the rotation is</p>
        </div>
        <div className="hidden gap-3 text-[10px] uppercase tracking-[0.16em] sm:flex">
          <span>RSI &gt; 60 · momentum</span>
          <span>RSI &lt; 40 · weakness</span>
        </div>
      </header>
      <ul className="space-y-1.5">
        {sorted.map((s) => {
          const width = (Math.abs(s.changePct) / max) * 90;
          const up = s.changePct >= 0;
          return (
            <li
              key={s.ticker}
              className="grid grid-cols-[100px_1fr_70px_70px] items-center gap-3 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/40 px-3 py-2"
            >
              <span className="text-xs font-medium text-[var(--color-text-primary)]">{s.name}</span>
              <div className="relative h-6 overflow-hidden rounded">
                <div className="absolute left-1/2 top-1/2 h-px w-full -translate-y-1/2 bg-[var(--color-border-subtle)]" />
                <div
                  className="absolute top-0 h-full rounded-sm"
                  style={{
                    width: `${width / 2}%`,
                    background: up ? "var(--color-up)" : "var(--color-down)",
                    left: up ? "50%" : `${50 - width / 2}%`,
                    opacity: 0.7,
                  }}
                />
              </div>
              <span
                className="text-right font-mono-numbers text-xs"
                style={{ color: up ? "var(--color-up)" : "var(--color-down)" }}
              >
                {up ? "+" : ""}
                {s.changePct.toFixed(2)}%
              </span>
              <span
                className="text-right font-mono-numbers text-[10px] uppercase tracking-[0.16em]"
                style={{
                  color: s.rsi14 > 60 ? "var(--color-up)" : s.rsi14 < 40 ? "var(--color-down)" : "var(--color-text-tertiary)",
                }}
              >
                RSI {s.rsi14}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
