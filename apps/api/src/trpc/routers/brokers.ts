import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../init.js";
import { db, schema } from "@marketpulse/db";
import { and, desc, eq } from "drizzle-orm";
import {
  SUPPORTED_BROKERS,
  encryptCredentials,
  decryptCredentials,
  getAdapter,
  buildBrokerDeepLink,
  type BrokerCredentials,
  type BrokerId,
} from "../../brokers/index.js";
import { Redis } from "@upstash/redis";

const BROKER_IDS = ["groww", "zerodha", "upstox", "angelone"] as const;

let redis: Redis | null = null;
function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return redis;
}

function buildRedirectUri(broker: BrokerId): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/settings/broker/callback?broker=${broker}`;
}

export const brokersRouter = router({
  supported: protectedProcedure.query(() => SUPPORTED_BROKERS),

  list: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db
      .select({
        id: schema.brokerConnections.id,
        broker: schema.brokerConnections.broker,
        connectionStatus: schema.brokerConnections.connectionStatus,
        lastSyncedAt: schema.brokerConnections.lastSyncedAt,
        lastError: schema.brokerConnections.lastError,
        createdAt: schema.brokerConnections.createdAt,
      })
      .from(schema.brokerConnections)
      .where(eq(schema.brokerConnections.userId, ctx.user.id));
    return rows;
  }),

  // OAuth start: returns the auth URL the client should redirect to. We stash a
  // short-lived state nonce in Redis to prevent CSRF and bind the callback to this user.
  startOAuth: protectedProcedure
    .input(z.object({ broker: z.enum(["zerodha", "upstox"]) }))
    .mutation(async ({ ctx, input }) => {
      const adapter = getAdapter(input.broker);
      if (!adapter.buildAuthUrl) throw new TRPCError({ code: "BAD_REQUEST", message: "OAuth not supported" });
      const state = crypto.randomUUID();
      await getRedis().set(`broker:oauth:${state}`, { userId: ctx.user.id, broker: input.broker }, { ex: 600 });
      const authUrl = adapter.buildAuthUrl(state, buildRedirectUri(input.broker));
      return { authUrl, state };
    }),

  // OAuth complete: called from /settings/broker/callback once the user comes back
  completeOAuth: protectedProcedure
    .input(z.object({ broker: z.enum(["zerodha", "upstox"]), code: z.string(), state: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const stateKey = `broker:oauth:${input.state}`;
      const stored = await getRedis().get<{ userId: string; broker: string }>(stateKey);
      if (!stored || stored.userId !== ctx.user.id || stored.broker !== input.broker) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid OAuth state" });
      }
      await getRedis().del(stateKey);

      const adapter = getAdapter(input.broker);
      if (!adapter.exchangeCode) throw new TRPCError({ code: "BAD_REQUEST" });
      let creds: BrokerCredentials;
      try {
        creds = await adapter.exchangeCode({ code: input.code, redirectUri: buildRedirectUri(input.broker) });
      } catch (err) {
        throw new TRPCError({ code: "BAD_REQUEST", message: err instanceof Error ? err.message : "exchange failed" });
      }

      const encrypted = encryptCredentials(creds as unknown as Record<string, unknown>);
      await db
        .insert(schema.brokerConnections)
        .values({
          userId: ctx.user.id,
          broker: input.broker,
          encryptedCredentials: encrypted,
          connectionStatus: "active",
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.brokerConnections.userId, schema.brokerConnections.broker],
          set: {
            encryptedCredentials: encrypted,
            connectionStatus: "active",
            lastError: null,
            updatedAt: new Date(),
          },
        });
      return { success: true };
    }),

  // Direct keys flow: Groww + Angel One
  storeKeys: protectedProcedure
    .input(
      z.object({
        broker: z.enum(["groww", "angelone"]),
        apiKey: z.string().min(1),
        apiSecret: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const adapter = getAdapter(input.broker);
      if (!adapter.validateKeys) throw new TRPCError({ code: "BAD_REQUEST" });
      let creds: BrokerCredentials;
      try {
        creds = await adapter.validateKeys({ apiKey: input.apiKey, apiSecret: input.apiSecret });
      } catch (err) {
        throw new TRPCError({ code: "BAD_REQUEST", message: err instanceof Error ? err.message : "validation failed" });
      }
      const encrypted = encryptCredentials(creds as unknown as Record<string, unknown>);
      await db
        .insert(schema.brokerConnections)
        .values({
          userId: ctx.user.id,
          broker: input.broker,
          encryptedCredentials: encrypted,
          connectionStatus: "active",
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.brokerConnections.userId, schema.brokerConnections.broker],
          set: {
            encryptedCredentials: encrypted,
            connectionStatus: "active",
            lastError: null,
            updatedAt: new Date(),
          },
        });
      return { success: true };
    }),

  disconnect: protectedProcedure
    .input(z.object({ broker: z.enum(BROKER_IDS) }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(schema.brokerConnections)
        .where(
          and(
            eq(schema.brokerConnections.userId, ctx.user.id),
            eq(schema.brokerConnections.broker, input.broker),
          ),
        );
      await db
        .delete(schema.brokerHoldingsCache)
        .where(
          and(
            eq(schema.brokerHoldingsCache.userId, ctx.user.id),
            eq(schema.brokerHoldingsCache.broker, input.broker),
          ),
        );
      return { success: true };
    }),

  syncHoldings: protectedProcedure
    .input(z.object({ broker: z.enum(BROKER_IDS) }))
    .mutation(async ({ ctx, input }) => {
      const [conn] = await db
        .select()
        .from(schema.brokerConnections)
        .where(
          and(
            eq(schema.brokerConnections.userId, ctx.user.id),
            eq(schema.brokerConnections.broker, input.broker),
          ),
        )
        .limit(1);
      if (!conn) throw new TRPCError({ code: "NOT_FOUND" });
      const adapter = getAdapter(input.broker);
      const creds = decryptCredentials<BrokerCredentials>(conn.encryptedCredentials);
      let holdings;
      try {
        holdings = await adapter.fetchHoldings(creds);
      } catch (err) {
        await db
          .update(schema.brokerConnections)
          .set({
            connectionStatus: "error",
            lastError: err instanceof Error ? err.message : String(err),
            updatedAt: new Date(),
          })
          .where(eq(schema.brokerConnections.id, conn.id));
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: err instanceof Error ? err.message : "sync failed" });
      }

      // Replace the cache for this (user, broker)
      await db
        .delete(schema.brokerHoldingsCache)
        .where(
          and(
            eq(schema.brokerHoldingsCache.userId, ctx.user.id),
            eq(schema.brokerHoldingsCache.broker, input.broker),
          ),
        );
      if (holdings.length > 0) {
        await db.insert(schema.brokerHoldingsCache).values(
          holdings.map((h) => ({
            userId: ctx.user.id,
            broker: input.broker,
            symbol: h.symbol,
            quantity: h.quantity,
            avgPrice: h.avgPrice ?? null,
            currentPrice: h.currentPrice ?? null,
          })),
        );
      }
      await db
        .update(schema.brokerConnections)
        .set({ connectionStatus: "active", lastError: null, lastSyncedAt: new Date(), updatedAt: new Date() })
        .where(eq(schema.brokerConnections.id, conn.id));
      return { count: holdings.length };
    }),

  holdings: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(schema.brokerHoldingsCache)
      .where(eq(schema.brokerHoldingsCache.userId, ctx.user.id))
      .orderBy(desc(schema.brokerHoldingsCache.fetchedAt));
  }),

  /**
   * Returns ready-to-open URLs for the user's preferred broker (or the user-supplied
   * broker override). The web client picks scheme vs web URL based on UA.
   */
  deepLink: protectedProcedure
    .input(
      z.object({
        symbol: z.string().min(1).max(40),
        broker: z.enum(BROKER_IDS).optional(),
        exchange: z.enum(["NSE", "BSE"]).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      let broker: BrokerId | null = input.broker ?? null;
      if (!broker) {
        const [profile] = await db
          .select({ preferred: schema.users.preferredBroker })
          .from(schema.users)
          .where(eq(schema.users.id, ctx.user.id))
          .limit(1);
        broker = (profile?.preferred as BrokerId | null) ?? null;
      }
      if (!broker) return { broker: null, urls: null } as const;
      const urls = buildBrokerDeepLink({ broker, symbol: input.symbol, exchange: input.exchange });
      return { broker, urls } as const;
    }),
});
