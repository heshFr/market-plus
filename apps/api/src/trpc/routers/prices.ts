import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { assetPrices, assetCandles } from "@marketpulse/db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { candleRequestSchema } from "@marketpulse/shared";
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

export const pricesRouter = router({
  latest: publicProcedure.input(z.object({ symbols: z.array(z.string()).min(1).max(100) })).query(async ({ input }) => {
    const results: Record<string, unknown> = {};
    const pipeline = redis.pipeline();
    for (const symbol of input.symbols) {
      pipeline.get(`price:${symbol}`);
    }
    const cached = await pipeline.exec();
    input.symbols.forEach((symbol, i) => {
      if (cached[i]) results[symbol] = cached[i];
    });
    return results;
  }),

  candles: publicProcedure.input(candleRequestSchema).query(async ({ input }) => {
    const conditions = [
      eq(assetCandles.symbol, input.symbol),
      eq(assetCandles.interval, input.interval),
    ];
    if (input.from) conditions.push(gte(assetCandles.timestamp, new Date(input.from * 1000)));
    if (input.to) conditions.push(lte(assetCandles.timestamp, new Date(input.to * 1000)));

    return db.select().from(assetCandles)
      .where(and(...conditions))
      .orderBy(desc(assetCandles.timestamp))
      .limit(input.limit);
  }),

  history: publicProcedure.input(z.object({
    symbol: z.string(),
    days: z.number().int().min(1).max(365).default(30),
  })).query(async ({ input }) => {
    const from = new Date();
    from.setDate(from.getDate() - input.days);
    return db.select().from(assetPrices)
      .where(and(eq(assetPrices.symbol, input.symbol), gte(assetPrices.timestamp, from)))
      .orderBy(desc(assetPrices.timestamp))
      .limit(1000);
  }),

  /**
   * Macro snapshot — the six values that anchor every Indian trader's morning:
   * Nifty50, BankNifty, IndiaVIX, INR/USD, Brent crude, Gold.
   * Pulls the most recent row per symbol from `asset_prices`.
   */
  macroSnapshot: publicProcedure.query(async () => {
    const SYMBOLS = ["NIFTY50", "BANKNIFTY", "INDIAVIX", "INRUSD", "BRENT", "XAU"] as const;
    type Sym = (typeof SYMBOLS)[number];
    const result: Record<Sym, { price: number; changePct: number | null; updatedAt: Date } | null> = {
      NIFTY50: null,
      BANKNIFTY: null,
      INDIAVIX: null,
      INRUSD: null,
      BRENT: null,
      XAU: null,
    };
    for (const sym of SYMBOLS) {
      const [row] = await db
        .select()
        .from(assetPrices)
        .where(eq(assetPrices.symbol, sym))
        .orderBy(desc(assetPrices.timestamp))
        .limit(1);
      if (!row) continue;
      result[sym] = {
        price: Number(row.price),
        changePct: row.changePct != null ? Number(row.changePct) : null,
        updatedAt: row.timestamp,
      };
    }
    return result;
  }),
});
