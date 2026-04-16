import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { alertRules, alertHistory } from "@marketpulse/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { createAlertRuleSchema, updateAlertRuleSchema } from "@marketpulse/shared";

export const alertsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(alertRules).where(eq(alertRules.userId, ctx.user.id)).orderBy(desc(alertRules.createdAt));
  }),

  create: protectedProcedure.input(createAlertRuleSchema).mutation(async ({ ctx, input }) => {
    const [rule] = await db.insert(alertRules).values({
      userId: ctx.user.id,
      name: input.name,
      conditions: input.conditions,
      channels: input.channels,
      cooldownMinutes: input.cooldownMinutes,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    }).returning();
    return rule;
  }),

  update: protectedProcedure.input(z.object({ id: z.string().uuid() }).merge(updateAlertRuleSchema)).mutation(async ({ ctx, input }) => {
    const { id, expiresAt, ...rest } = input;
    const updates: Record<string, unknown> = { ...rest, updatedAt: new Date() };
    if (expiresAt !== undefined) updates.expiresAt = expiresAt ? new Date(expiresAt) : null;
    const [rule] = await db.update(alertRules).set(updates).where(and(eq(alertRules.id, id), eq(alertRules.userId, ctx.user.id))).returning();
    return rule;
  }),

  delete: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    await db.delete(alertRules).where(and(eq(alertRules.id, input.id), eq(alertRules.userId, ctx.user.id)));
    return { success: true };
  }),

  history: protectedProcedure.input(z.object({ ruleId: z.string().uuid().optional(), limit: z.number().default(50) })).query(async ({ ctx, input }) => {
    if (input.ruleId) {
      return db.select().from(alertHistory).where(eq(alertHistory.ruleId, input.ruleId)).orderBy(desc(alertHistory.triggeredAt)).limit(input.limit);
    }
    const userRules = await db.select({ id: alertRules.id }).from(alertRules).where(eq(alertRules.userId, ctx.user.id));
    const ruleIds = userRules.map((r) => r.id);
    if (ruleIds.length === 0) return [];
    return db.select().from(alertHistory).where(inArray(alertHistory.ruleId, ruleIds)).orderBy(desc(alertHistory.triggeredAt)).limit(input.limit);
  }),
});
