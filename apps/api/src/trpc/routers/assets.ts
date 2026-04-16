import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { assets } from "@marketpulse/db/schema";
import { like, eq, or, sql } from "drizzle-orm";
import { assetSearchSchema } from "@marketpulse/shared";

export const assetsRouter = router({
  search: publicProcedure.input(assetSearchSchema).query(async ({ input }) => {
    const conditions = [
      like(assets.symbol, `%${input.query.toUpperCase()}%`),
      like(sql`LOWER(${assets.name})`, `%${input.query.toLowerCase()}%`),
    ];
    if (input.type) conditions.push(eq(assets.type, input.type));

    const results = await db
      .select({ symbol: assets.symbol, name: assets.name, type: assets.type, exchange: assets.exchange })
      .from(assets)
      .where(or(...conditions))
      .limit(input.limit);
    return results;
  }),

  getBySymbol: publicProcedure.input(z.object({ symbol: z.string() })).query(async ({ input }) => {
    const [result] = await db.select().from(assets).where(eq(assets.symbol, input.symbol)).limit(1);
    return result ?? null;
  }),

  trending: publicProcedure.input(z.object({ type: z.string().optional(), limit: z.number().default(20) })).query(async ({ input }) => {
    if (input.type) {
      return db.select().from(assets).where(eq(assets.type, input.type)).limit(input.limit);
    }
    return db.select().from(assets).limit(input.limit);
  }),

  bySector: publicProcedure.input(z.object({ sector: z.string() })).query(async ({ input }) => {
    return db.select().from(assets).where(eq(assets.sector, input.sector));
  }),
});
