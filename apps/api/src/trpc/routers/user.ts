import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { userPreferences } from "@marketpulse/db/schema";
import { eq } from "drizzle-orm";

export const userRouter = router({
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, ctx.user.id));
    return prefs ?? null;
  }),

  updatePreferences: protectedProcedure.input(z.object({
    theme: z.enum(["dark", "light"]).optional(),
    timezone: z.string().optional(),
    notificationPreferences: z.record(z.unknown()).optional(),
  })).mutation(async ({ ctx, input }) => {
    const existing = await db.select().from(userPreferences).where(eq(userPreferences.userId, ctx.user.id));
    if (existing.length === 0) {
      const [prefs] = await db.insert(userPreferences).values({
        userId: ctx.user.id,
        ...input,
        updatedAt: new Date(),
      }).returning();
      return prefs;
    }
    const [prefs] = await db.update(userPreferences).set({ ...input, updatedAt: new Date() })
      .where(eq(userPreferences.userId, ctx.user.id)).returning();
    return prefs;
  }),

  completeOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
    await db.update(userPreferences).set({ onboardingCompleted: new Date() })
      .where(eq(userPreferences.userId, ctx.user.id));
    return { success: true };
  }),
});
