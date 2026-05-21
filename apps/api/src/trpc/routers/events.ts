import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db, schema } from "@marketpulse/db";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";

const FEED_LIMIT_DEFAULT = 20;

export const eventsRouter = router({
  // Editorial feed for the homepage — top events with at least one insight, ordered
  // by recency-weighted severity. Each row carries its top insight inline so the
  // dashboard can render in one round-trip.
  feed: publicProcedure
    .input(
      z
        .object({
          limit: z.number().min(1).max(50).default(FEED_LIMIT_DEFAULT),
          regions: z.array(z.string()).optional(),
          categories: z.array(z.string()).optional(),
        })
        .optional()
        .default({}),
    )
    .query(async ({ input }) => {
      const limit = input.limit ?? FEED_LIMIT_DEFAULT;
      const since = new Date(Date.now() - 48 * 60 * 60 * 1000);

      const conditions = [gte(schema.events.detectedAt, since)];
      if (input.regions?.length) {
        conditions.push(sql`${schema.events.regions} && ${input.regions}`);
      }
      if (input.categories?.length) {
        conditions.push(sql`${schema.events.categories} && ${input.categories}`);
      }

      const events = await db
        .select()
        .from(schema.events)
        .where(and(...conditions))
        .orderBy(desc(schema.events.detectedAt))
        .limit(limit);

      if (events.length === 0) return [];

      const eventIds = events.map((e) => e.id);
      const insights = await db
        .select()
        .from(schema.insights)
        .where(inArray(schema.insights.triggeringEventId, eventIds))
        .orderBy(desc(schema.insights.confidenceScore));

      const insightsByEvent = new Map<string, typeof insights>();
      for (const ins of insights) {
        if (!ins.triggeringEventId) continue;
        const list = insightsByEvent.get(ins.triggeringEventId) ?? [];
        list.push(ins);
        insightsByEvent.set(ins.triggeringEventId, list);
      }

      return events.map((event) => ({
        ...event,
        insights: insightsByEvent.get(event.id) ?? [],
      }));
    }),

  byId: publicProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const [event] = await db
        .select()
        .from(schema.events)
        .where(eq(schema.events.id, input.id))
        .limit(1);
      if (!event) return null;
      const insights = await db
        .select()
        .from(schema.insights)
        .where(eq(schema.insights.triggeringEventId, input.id))
        .orderBy(desc(schema.insights.confidenceScore));
      const linkedAssets = await db
        .select()
        .from(schema.eventAssets)
        .where(eq(schema.eventAssets.eventId, input.id));
      return { ...event, insights, linkedAssets };
    }),

  // Insights for a single asset — used by /asset/[symbol]
  insightsForSymbol: publicProcedure
    .input(z.object({ symbol: z.string(), limit: z.number().default(10) }))
    .query(async ({ input }) => {
      const insights = await db
        .select()
        .from(schema.insights)
        .where(eq(schema.insights.symbol, input.symbol.toUpperCase()))
        .orderBy(desc(schema.insights.createdAt))
        .limit(input.limit);
      if (insights.length === 0) return [];
      const eventIds = insights.map((i) => i.triggeringEventId).filter((x): x is string => !!x);
      const events = eventIds.length
        ? await db.select().from(schema.events).where(inArray(schema.events.id, eventIds))
        : [];
      const eventMap = new Map(events.map((e) => [e.id, e]));
      return insights.map((i) => ({
        ...i,
        event: i.triggeringEventId ? eventMap.get(i.triggeringEventId) ?? null : null,
      }));
    }),

  // Lightweight summary for the dashboard KPI strip
  todaySnapshot: publicProcedure.query(async () => {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [eventsRow] = await db
      .select({ n: count() })
      .from(schema.events)
      .where(gte(schema.events.detectedAt, since));

    const [insightsRow] = await db
      .select({ n: count() })
      .from(schema.insights)
      .where(gte(schema.insights.createdAt, since));

    const dirRows = await db
      .select({ direction: schema.insights.direction, n: count() })
      .from(schema.insights)
      .where(gte(schema.insights.createdAt, since))
      .groupBy(schema.insights.direction);

    const byDirection = {
      up: 0,
      down: 0,
      unclear: 0,
    } as Record<"up" | "down" | "unclear", number>;
    for (const r of dirRows) {
      const k = (r.direction ?? "unclear") as keyof typeof byDirection;
      byDirection[k] = Number(r.n);
    }

    return {
      events24h: Number(eventsRow?.n ?? 0),
      insights24h: Number(insightsRow?.n ?? 0),
      byDirection,
    };
  }),

  eventsForSymbol: publicProcedure
    .input(z.object({ symbol: z.string(), limit: z.number().default(10) }))
    .query(async ({ input }) => {
      const links = await db
        .select()
        .from(schema.eventAssets)
        .where(eq(schema.eventAssets.symbol, input.symbol.toUpperCase()));
      if (links.length === 0) return [];
      const ids = links.map((l) => l.eventId);
      return db
        .select()
        .from(schema.events)
        .where(inArray(schema.events.id, ids))
        .orderBy(desc(schema.events.detectedAt))
        .limit(input.limit);
    }),

  /** Top-conviction insights for the dashboard "Today's calls" surface. */
  topConvictions: publicProcedure
    .input(
      z
        .object({
          limit: z.number().min(1).max(50).default(8),
          minConfidence: z.number().min(0).max(1).default(0.55),
        })
        .optional()
        .default({}),
    )
    .query(async ({ input }) => {
      const limit = input.limit ?? 8;
      const minConf = input.minConfidence ?? 0.55;
      const since = new Date(Date.now() - 16 * 60 * 60 * 1000);
      const rows = (await db.execute(sql`
        SELECT
          i.id                    AS insight_id,
          i.symbol,
          i.direction,
          i.predicted_horizon     AS horizon,
          i.raw_confidence,
          i.calibrated_confidence,
          i.created_at            AS created_at,
          i.explanation_beginner,
          i.explanation_expert,
          i.triggering_event_id   AS event_id,
          e.title                 AS event_title,
          e.url                   AS event_url,
          e.categories            AS categories,
          o.horizon_ends_at,
          o.hit,
          o.resolved_at
        FROM insights i
        LEFT JOIN events e   ON e.id = i.triggering_event_id
        LEFT JOIN outcomes o ON o.insight_id = i.id
        WHERE i.created_at >= ${since}
          AND i.direction IN ('up', 'down')
          AND i.calibrated_confidence >= ${minConf}
        ORDER BY i.calibrated_confidence DESC NULLS LAST, i.created_at DESC
        LIMIT ${limit};
      `)) as unknown as Array<{
        insight_id: string;
        symbol: string;
        direction: string;
        horizon: string | null;
        raw_confidence: number | null;
        calibrated_confidence: number | null;
        created_at: Date;
        explanation_beginner: string | null;
        explanation_expert: string | null;
        event_id: string | null;
        event_title: string | null;
        event_url: string | null;
        categories: string[] | null;
        horizon_ends_at: Date | null;
        hit: boolean | null;
        resolved_at: Date | null;
      }>;
      return rows.map((r) => ({
        insightId: r.insight_id,
        symbol: r.symbol,
        direction: r.direction as "up" | "down",
        horizon: r.horizon,
        rawConfidence: r.raw_confidence != null ? Number(r.raw_confidence) : null,
        calibratedConfidence: r.calibrated_confidence != null ? Number(r.calibrated_confidence) : null,
        createdAt: r.created_at,
        explanationBeginner: r.explanation_beginner,
        explanationExpert: r.explanation_expert,
        eventId: r.event_id,
        eventTitle: r.event_title,
        eventUrl: r.event_url,
        categories: r.categories ?? [],
        horizonEndsAt: r.horizon_ends_at,
        hit: r.hit,
        resolvedAt: r.resolved_at,
      }));
    }),

  /** Calendar lane — scheduled events occurring in the next N days. */
  upcomingScheduled: publicProcedure
    .input(
      z.object({ days: z.number().min(1).max(30).default(14), limit: z.number().default(10) }).optional().default({}),
    )
    .query(async ({ input }) => {
      const days = input.days ?? 14;
      const limit = input.limit ?? 10;
      const now = new Date();
      const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      const rows = await db
        .select({
          id: schema.events.id,
          title: schema.events.title,
          summary: schema.events.summary,
          categories: schema.events.categories,
          regions: schema.events.regions,
          severity: schema.events.severity,
          occurredAt: schema.events.occurredAt,
        })
        .from(schema.events)
        .where(
          and(
            eq(schema.events.isScheduled, true),
            gte(schema.events.occurredAt, now),
            sql`${schema.events.occurredAt} <= ${until}`,
          ),
        )
        .orderBy(schema.events.occurredAt)
        .limit(limit);
      return rows;
    }),
});
