import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { MacroSnapshot } from "./types";

const SYMBOLS = ["NIFTY50", "BANKNIFTY", "INDIAVIX", "INRUSD", "BRENT", "XAU"] as const;

interface Row { symbol: string; price: string | null; ts: Date | null; }

export async function macroSnapshot(): Promise<MacroSnapshot> {
  const symbolListSql = sql.raw(SYMBOLS.map((s) => `'${s}'`).join(","));
  const rows = (await db.execute(sql`
    SELECT DISTINCT ON (symbol) symbol, price::text AS price, timestamp AS ts
    FROM asset_prices
    WHERE symbol IN (${symbolListSql})
    ORDER BY symbol, timestamp DESC;
  `)) as unknown as Row[];

  const map: Record<string, number | null> = {};
  for (const s of SYMBOLS) map[s] = null;
  for (const r of rows) map[r.symbol] = r.price !== null ? Number(r.price) : null;

  return {
    nifty50: map.NIFTY50 ?? null,
    bankNifty: map.BANKNIFTY ?? null,
    indiaVix: map.INDIAVIX ?? null,
    inrUsd: map.INRUSD ?? null,
    brent: map.BRENT ?? null,
    goldXau: map.XAU ?? null,
    rbiRepo: null,
    gsec10y: null,
    asOf: new Date(),
  };
}
