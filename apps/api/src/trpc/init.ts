import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { verifyAuth, type AuthUser } from "../middleware/auth.js";
import { checkRateLimit, type RateLimitTier } from "../middleware/rate-limit.js";

export interface TRPCContext extends Record<string, unknown> {
  user: AuthUser | null;
  headers: Headers;
}

export async function createContext(opts: { req: Request }): Promise<TRPCContext> {
  const user = await verifyAuth(opts.req.headers.get("authorization") ?? undefined);
  return { user, headers: opts.req.headers };
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const rateLimitedProcedure = (tier: RateLimitTier = "standard") =>
  protectedProcedure.use(async ({ ctx, next }) => {
    const { success } = await checkRateLimit(ctx.user.id, tier);
    if (!success) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Rate limit exceeded" });
    }
    return next({ ctx });
  });
