import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { watchlists, watchlistItems } from "@marketpulse/db/schema";
import { eq, and, asc } from "drizzle-orm";

export const watchlistsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(watchlists).where(eq(watchlists.userId, ctx.user.id)).orderBy(asc(watchlists.sortOrder));
  }),

  getWithItems: protectedProcedure.input(z.object({ id: z.string().uuid() })).query(async ({ ctx, input }) => {
    const [wl] = await db.select().from(watchlists).where(and(eq(watchlists.id, input.id), eq(watchlists.userId, ctx.user.id)));
    if (!wl) return null;
    const items = await db.select().from(watchlistItems).where(eq(watchlistItems.watchlistId, input.id)).orderBy(asc(watchlistItems.sortOrder));
    return { ...wl, items };
  }),

  create: protectedProcedure.input(z.object({ name: z.string().min(1).max(100) })).mutation(async ({ ctx, input }) => {
    const [wl] = await db.insert(watchlists).values({ userId: ctx.user.id, name: input.name }).returning();
    return wl;
  }),

  delete: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    await db.delete(watchlists).where(and(eq(watchlists.id, input.id), eq(watchlists.userId, ctx.user.id)));
    return { success: true };
  }),

  addItem: protectedProcedure.input(z.object({ watchlistId: z.string().uuid(), symbol: z.string(), assetType: z.string() })).mutation(async ({ input }) => {
    const [item] = await db.insert(watchlistItems).values({
      watchlistId: input.watchlistId,
      symbol: input.symbol,
      assetType: input.assetType,
    }).returning();
    return item;
  }),

  removeItem: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ input }) => {
    await db.delete(watchlistItems).where(eq(watchlistItems.id, input.id));
    return { success: true };
  }),

  reorderItems: protectedProcedure.input(z.object({ watchlistId: z.string().uuid(), itemIds: z.array(z.string().uuid()) })).mutation(async ({ input }) => {
    await Promise.all(
      input.itemIds.map((id, index) =>
        db.update(watchlistItems).set({ sortOrder: index }).where(eq(watchlistItems.id, id))
      )
    );
    return { success: true };
  }),
});
