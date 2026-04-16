import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { aiInsights } from "@marketpulse/db/schema";
import { eq, desc, and, gt } from "drizzle-orm";

export const insightsRouter = router({
  latest: publicProcedure.input(z.object({ type: z.string().optional(), limit: z.number().default(10) })).query(async ({ input }) => {
    const conditions = [gt(aiInsights.expiresAt, new Date())];
    if (input.type) conditions.push(eq(aiInsights.type, input.type));
    return db.select().from(aiInsights).where(and(...conditions)).orderBy(desc(aiInsights.generatedAt)).limit(input.limit);
  }),

  morningBriefing: publicProcedure.query(async () => {
    const [briefing] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.type, "morning_briefing"), gt(aiInsights.expiresAt, new Date())))
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return briefing ?? null;
  }),

  marketClose: publicProcedure.query(async () => {
    const [summary] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.type, "market_close"), gt(aiInsights.expiresAt, new Date())))
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return summary ?? null;
  }),

  weeklyReport: publicProcedure.query(async () => {
    const [report] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.type, "sector_rotation"), gt(aiInsights.expiresAt, new Date())))
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return report ?? null;
  }),
});
