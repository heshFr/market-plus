import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { PriceLookup, ResolutionSource } from "./types";

const FINNHUB_BASE = process.env.FINNHUB_BASE_URL ?? "https://finnhub.io/api/v1";

function finnhubSymbol(symbol: string): string {
  const isIndex = ["NIFTY50", "BANKNIFTY", "SENSEX", "NIFTYIT", "NIFTYAUTO", "NIFTYPHARMA",
                   "NIFTYFMCG", "NIFTYMETAL", "NIFTYREALTY", "NIFTYENERGY", "NIFTYMID100"].includes(symbol);
  const isMacro = ["INRUSD", "BRENT", "WTI", "XAU", "MCXGOLD", "INDIAVIX"].includes(symbol);
  if (isIndex || isMacro) return symbol;
  return `${symbol}.NS`;
}

export async function fetchPriceFromFinnhub(symbol: string, asOf: Date): Promise<PriceLookup | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return null;

  const targetSec = Math.floor(asOf.getTime() / 1000);
  const fromSec = targetSec - 86400;
  const toSec = targetSec + 86400;
  const url = `${FINNHUB_BASE}/stock/candle?symbol=${encodeURIComponent(finnhubSymbol(symbol))}&resolution=D&from=${fromSec}&to=${toSec}&token=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as { s: string; c?: number[]; t?: number[] };
  if (data.s !== "ok" || !data.c?.length || !data.t?.length) return null;

  let bestIdx = 0;
  let bestDelta = Math.abs(data.t[0]! - targetSec);
  for (let i = 1; i < data.t.length; i++) {
    const d = Math.abs(data.t[i]! - targetSec);
    if (d < bestDelta) { bestDelta = d; bestIdx = i; }
  }
  return {
    symbol,
    ts: new Date(data.t[bestIdx]! * 1000),
    price: data.c[bestIdx]!,
    source: "finnhub" as ResolutionSource,
  };
}

export async function fetchCachedPrice(symbol: string, asOf: Date): Promise<PriceLookup | null> {
  const lo = new Date(asOf.getTime() - 60_000).toISOString();
  const hi = new Date(asOf.getTime() + 60_000).toISOString();
  const rows = (await db.execute(sql`
    SELECT price::float AS price, timestamp AS ts
    FROM asset_prices
    WHERE symbol = ${symbol}
      AND timestamp BETWEEN ${lo}::timestamptz AND ${hi}::timestamptz
    ORDER BY ABS(EXTRACT(EPOCH FROM (timestamp - ${asOf.toISOString()}::timestamptz)))
    LIMIT 1;
  `)) as unknown as { price: number; ts: Date }[];
  if (!rows[0]) return null;
  return { symbol, ts: rows[0].ts, price: rows[0].price, source: "cached" };
}

export async function fetchPriceAt(symbol: string, asOf: Date): Promise<PriceLookup | null> {
  try {
    const finn = await fetchPriceFromFinnhub(symbol, asOf);
    if (finn !== null) return finn;
  } catch (_) { /* fall through */ }
  return fetchCachedPrice(symbol, asOf);
}
