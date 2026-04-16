import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { dashboardLayouts } from "@marketpulse/db/schema";
import { eq, and } from "drizzle-orm";
import { saveDashboardLayoutSchema, LAYOUT_TEMPLATES, type LayoutTemplate } from "@marketpulse/shared";
import { randomUUID } from "crypto";

export const dashboardRouter = router({
  getLayouts: protectedProcedure.query(async ({ ctx }) => {
    return db.select().from(dashboardLayouts).where(eq(dashboardLayouts.userId, ctx.user.id));
  }),

  getActive: protectedProcedure.query(async ({ ctx }) => {
    const [layout] = await db.select().from(dashboardLayouts)
      .where(and(eq(dashboardLayouts.userId, ctx.user.id), eq(dashboardLayouts.isActive, true)))
      .limit(1);
    return layout ?? null;
  }),

  save: protectedProcedure.input(saveDashboardLayoutSchema).mutation(async ({ ctx, input }) => {
    if (input.isActive) {
      await db.update(dashboardLayouts).set({ isActive: false }).where(eq(dashboardLayouts.userId, ctx.user.id));
    }
    const [layout] = await db.insert(dashboardLayouts).values({
      userId: ctx.user.id,
      name: input.name,
      widgets: input.widgets,
      isActive: input.isActive,
    }).returning();
    return layout;
  }),

  update: protectedProcedure.input(z.object({ id: z.string().uuid() }).merge(saveDashboardLayoutSchema.partial())).mutation(async ({ ctx, input }) => {
    const { id, ...updates } = input;
    if (updates.isActive) {
      await db.update(dashboardLayouts).set({ isActive: false }).where(eq(dashboardLayouts.userId, ctx.user.id));
    }
    const [layout] = await db.update(dashboardLayouts).set({ ...updates, updatedAt: new Date() })
      .where(and(eq(dashboardLayouts.id, id), eq(dashboardLayouts.userId, ctx.user.id)))
      .returning();
    return layout;
  }),

  delete: protectedProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    await db.delete(dashboardLayouts).where(and(eq(dashboardLayouts.id, input.id), eq(dashboardLayouts.userId, ctx.user.id)));
    return { success: true };
  }),

  getTemplates: protectedProcedure.query(() => {
    return Object.entries(LAYOUT_TEMPLATES).map(([key, template]) => ({
      id: key,
      ...template,
      widgets: template.widgets.map((w) => ({ ...w, id: randomUUID() })),
    }));
  }),

  applyTemplate: protectedProcedure.input(z.object({ template: z.string() })).mutation(async ({ ctx, input }) => {
    const template = LAYOUT_TEMPLATES[input.template as LayoutTemplate];
    if (!template) throw new Error("Invalid template");

    await db.update(dashboardLayouts).set({ isActive: false }).where(eq(dashboardLayouts.userId, ctx.user.id));

    const widgets = template.widgets.map((w) => ({ ...w, id: randomUUID() }));
    const [layout] = await db.insert(dashboardLayouts).values({
      userId: ctx.user.id,
      name: template.name,
      widgets,
      isActive: true,
    }).returning();
    return layout;
  }),
});
