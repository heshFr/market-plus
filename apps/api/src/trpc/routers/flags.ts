import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { TRPCError } from "@trpc/server";
import { getFlag, listFlags, setFlag, getFlagFull } from "@marketpulse/db/queries/feature-flags";

function assertAdmin(userId: string): void {
  const admins = (process.env.ADMIN_USER_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!admins.includes(userId)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
  }
}

export const flagsRouter = router({
  /** Public: any logged-in user can read a flag's bool value. */
  get: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(60), default: z.boolean().default(false) }))
    .query(async ({ input }) => {
      const v = await getFlag(input.key, input.default);
      return { key: input.key, enabled: v };
    }),

  /** Public: any logged-in user can read a flag's full record (used for client gating). */
  getFull: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(60) }))
    .query(async ({ input }) => {
      return (await getFlagFull(input.key)) ?? { enabled: false, config: {} };
    }),

  /** Admin-only: list all flags. */
  list: protectedProcedure.query(async ({ ctx }) => {
    assertAdmin(ctx.user.id);
    return listFlags();
  }),

  /** Admin-only: upsert a flag. */
  set: protectedProcedure
    .input(
      z.object({
        key: z.string().min(1).max(60),
        enabled: z.boolean(),
        config: z.record(z.unknown()).optional(),
        description: z.string().max(280).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      assertAdmin(ctx.user.id);
      await setFlag({
        key: input.key,
        enabled: input.enabled,
        config: input.config,
        description: input.description ?? null,
        updatedBy: ctx.user.id,
      });
      return { ok: true };
    }),
});
