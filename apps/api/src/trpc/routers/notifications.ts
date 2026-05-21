import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { notifications, pushSubscriptions } from "@marketpulse/db/schema";
import { eq, and, desc } from "drizzle-orm";

export const notificationsRouter = router({
  list: protectedProcedure.input(z.object({
    unreadOnly: z.boolean().default(false),
    limit: z.number().default(50),
  })).query(async ({ ctx, input }) => {
    const conditions = [eq(notifications.userId, ctx.user.id)];
    if (input.unreadOnly) conditions.push(eq(notifications.isRead, false));
    return db.select().from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(input.limit);
  }),

  unreadCount: protectedProcedure.query(async ({ ctx }) => {
    const result = await db.select().from(notifications)
      .where(and(eq(notifications.userId, ctx.user.id), eq(notifications.isRead, false)));
    return { count: result.length };
  }),

  markRead: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    await db.update(notifications).set({ isRead: true })
      .where(and(eq(notifications.id, input.id), eq(notifications.userId, ctx.user.id)));
    return { success: true };
  }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await db.update(notifications).set({ isRead: true })
      .where(and(eq(notifications.userId, ctx.user.id), eq(notifications.isRead, false)));
    return { success: true };
  }),

  subscribePush: protectedProcedure
    .input(
      z.object({
        endpoint: z.string().url(),
        p256dhKey: z.string().min(1),
        authKey: z.string().min(1),
        userAgent: z.string().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await db
        .insert(pushSubscriptions)
        .values({
          userId: ctx.user.id,
          endpoint: input.endpoint,
          p256dhKey: input.p256dhKey,
          authKey: input.authKey,
          userAgent: input.userAgent ?? null,
        })
        .onConflictDoNothing({ target: [pushSubscriptions.userId, pushSubscriptions.endpoint] });
      return { ok: true };
    }),

  unsubscribePush: protectedProcedure
    .input(z.object({ endpoint: z.string().url() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.userId, ctx.user.id), eq(pushSubscriptions.endpoint, input.endpoint)));
      return { ok: true };
    }),
});
