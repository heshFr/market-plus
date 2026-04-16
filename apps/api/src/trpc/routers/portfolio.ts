import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { portfolios, portfolioHoldings } from "@marketpulse/db/schema";
import { eq, and } from "drizzle-orm";
import { createPortfolioSchema, addHoldingSchema, updateHoldingSchema } from "@marketpulse/shared";

export const portfolioRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(portfolios).where(eq(portfolios.userId, ctx.user.id));
  }),

  getWithHoldings: protectedProcedure.input(z.object({ id: z.string().uuid() })).query(async ({ ctx, input }) => {
    const [portfolio] = await db.select().from(portfolios).where(and(eq(portfolios.id, input.id), eq(portfolios.userId, ctx.user.id)));
    if (!portfolio) return null;
    const holdings = await db.select().from(portfolioHoldings).where(eq(portfolioHoldings.portfolioId, input.id));
    return { ...portfolio, holdings };
  }),

  create: protectedProcedure.input(createPortfolioSchema).mutation(async ({ ctx, input }) => {
    const [p] = await db.insert(portfolios).values({ userId: ctx.user.id, name: input.name }).returning();
    return p;
  }),

  delete: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    await db.delete(portfolios).where(and(eq(portfolios.id, input.id), eq(portfolios.userId, ctx.user.id)));
    return { success: true };
  }),

  addHolding: protectedProcedure.input(z.object({ portfolioId: z.string().uuid() }).merge(addHoldingSchema)).mutation(async ({ input }) => {
    const [h] = await db.insert(portfolioHoldings).values({
      portfolioId: input.portfolioId,
      symbol: input.symbol,
      quantity: input.quantity,
      avgBuyPrice: input.avgBuyPrice,
    }).returning();
    return h;
  }),

  updateHolding: protectedProcedure.input(z.object({ id: z.string().uuid() }).merge(updateHoldingSchema)).mutation(async ({ input }) => {
    const { id, ...updates } = input;
    const [h] = await db.update(portfolioHoldings).set(updates).where(eq(portfolioHoldings.id, id)).returning();
    return h;
  }),

  removeHolding: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ input }) => {
    await db.delete(portfolioHoldings).where(eq(portfolioHoldings.id, input.id));
    return { success: true };
  }),
});
