import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { userPreferences, users } from "@marketpulse/db/schema";
import { eq, sql } from "drizzle-orm";
import { getSupabaseAdmin } from "../../lib/supabase-admin.js";

const REGION_VALUES = ["global", "us", "india", "europe", "asia", "crypto"] as const;
const EXPERIENCE_VALUES = ["beginner", "intermediate", "advanced"] as const;
const UI_MODE_VALUES = ["learn", "expert"] as const;

export const userRouter = router({
  // ---------- Profile (new schema for the pivot) ----------
  getProfile: protectedProcedure.query(async ({ ctx }) => {
    const [profile] = await db.select().from(users).where(eq(users.id, ctx.user.id));
    if (profile) return profile;
    // Auto-trigger should have created the row, but be defensive
    const [created] = await db
      .insert(users)
      .values({ id: ctx.user.id, email: ctx.user.email })
      .onConflictDoNothing()
      .returning();
    return created ?? null;
  }),

  setUiMode: protectedProcedure
    .input(z.object({ uiMode: z.enum(UI_MODE_VALUES) }))
    .mutation(async ({ ctx, input }) => {
      const [updated] = await db
        .update(users)
        .set({ uiMode: input.uiMode, updatedAt: new Date() })
        .where(eq(users.id, ctx.user.id))
        .returning();
      return updated;
    }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        uiMode: z.enum(UI_MODE_VALUES).optional(),
        experienceLevel: z.enum(EXPERIENCE_VALUES).optional(),
        regionFocus: z.array(z.enum(REGION_VALUES)).min(1).optional(),
        country: z.string().min(2).max(4).optional(),
        preferredCurrency: z.string().max(8).optional(),
        displayName: z.string().min(1).max(80).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await db
        .update(users)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(users.id, ctx.user.id))
        .returning();
      return updated;
    }),

  completeOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
    const now = new Date();
    await db
      .update(users)
      .set({ onboardingCompletedAt: now, updatedAt: now })
      .where(eq(users.id, ctx.user.id));
    // Keep legacy preferences flag in sync
    await db
      .update(userPreferences)
      .set({ onboardingCompleted: now })
      .where(eq(userPreferences.userId, ctx.user.id));
    return { success: true };
  }),

  // ---------- Legacy preferences (keep for theme/timezone/notifications) ----------
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, ctx.user.id));
    return prefs ?? null;
  }),

  updatePreferences: protectedProcedure
    .input(
      z.object({
        theme: z.enum(["dark", "light"]).optional(),
        timezone: z.string().optional(),
        notificationPreferences: z.record(z.unknown()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await db.select().from(userPreferences).where(eq(userPreferences.userId, ctx.user.id));
      if (existing.length === 0) {
        const [prefs] = await db
          .insert(userPreferences)
          .values({ userId: ctx.user.id, ...input, updatedAt: new Date() })
          .returning();
        return prefs;
      }
      const [prefs] = await db
        .update(userPreferences)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(userPreferences.userId, ctx.user.id))
        .returning();
      return prefs;
    }),

  /**
   * DPDP Act 2023 §5(6) — Right to Erasure.
   * Cascades through every user-owned table and writes an audit_log entry.
   * Auth user (Supabase) is NOT removed here; caller's UI must follow up with
   * a Supabase auth.admin.deleteUser() if a full purge is requested.
   */
  deleteAccount: protectedProcedure
    .input(z.object({ confirm: z.literal("DELETE MY ACCOUNT") }))
    .mutation(async ({ ctx }) => {
      const uid = ctx.user.id;
      await db.execute(sql`
        WITH del_audit AS (
          INSERT INTO audit_log (user_id, actor, action, target_type, target_id, metadata)
          VALUES (${uid}, 'user', 'account.delete_requested', 'user', ${uid}, '{}'::jsonb)
          RETURNING 1
        )
        SELECT 1 FROM del_audit;
      `);
      // Per-table purge (sequential, parameterised). Tables with on-delete-cascade
      // off auth.users are not exhaustive here — we delete each explicitly so the
      // intent is auditable.
      const TABLES_BY_USER = [
        "push_subscriptions",
        "broker_holdings_cache",
        "broker_connections",
        "watchlist_items",
        "watchlists",
        "alert_history",
        "alert_rules",
        "portfolios",
        "notifications",
        "dashboards",
        "user_preferences",
      ];
      for (const t of TABLES_BY_USER) {
        await db.execute(sql.raw(`DELETE FROM ${t} WHERE user_id = '${uid.replace(/'/g, "''")}';`));
      }
      // users row last (no FK cascade in place to auth.users)
      await db.execute(sql`DELETE FROM users WHERE id = ${uid};`);

      // Finally, remove the Supabase auth row so the email can be reused.
      const admin = getSupabaseAdmin();
      let authPurged: "ok" | "skipped" | "error" = "skipped";
      let authError: string | null = null;
      if (admin) {
        const { error } = await admin.auth.admin.deleteUser(uid);
        if (error) {
          authPurged = "error";
          authError = error.message;
        } else {
          authPurged = "ok";
        }
      }
      return { ok: true, deletedAt: new Date().toISOString(), authPurged, authError };
    }),
});
