import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { aiInsights } from "@marketpulse/db/schema";
import { eq, desc, and, gt, sql } from "drizzle-orm";

export interface TrackRecordSummary {
  totalResolved: number;
  hits: number;
  hitRate: number;
  brierScore: number | null;
  byCategory: Array<{ category: string; nResolved: number; hits: number; hitRate: number }>;
}

export interface RecentResolvedRow {
  insightId: string;
  symbol: string;
  predictedDirection: string;
  realizedDirection: string | null;
  hit: boolean | null;
  returnPct: number | null;
  resolvedAt: Date | null;
  eventTitle: string | null;
  category: string | null;
  calibratedConfidence: number | null;
}

export const insightsRouter = router({
  latest: publicProcedure.input(z.object({ type: z.string().optional(), limit: z.number().default(10) })).query(async ({ input }) => {
    const conditions = [gt(aiInsights.expiresAt, new Date())];
    if (input.type) conditions.push(eq(aiInsights.type, input.type));
    return db.select().from(aiInsights).where(and(...conditions)).orderBy(desc(aiInsights.generatedAt)).limit(input.limit);
  }),

  morningBriefing: publicProcedure.query(async () => {
    const [briefing] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.type, "morning_briefing"), gt(aiInsights.expiresAt, new Date())))
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return briefing ?? null;
  }),

  marketClose: publicProcedure.query(async () => {
    const [summary] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.type, "market_close"), gt(aiInsights.expiresAt, new Date())))
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return summary ?? null;
  }),

  weeklyReport: publicProcedure.query(async () => {
    const [report] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.type, "sector_rotation"), gt(aiInsights.expiresAt, new Date())))
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return report ?? null;
  }),

  trackRecordSummary: publicProcedure.query(async (): Promise<TrackRecordSummary> => {
    const overallRows = (await db.execute(sql`
      SELECT
        COUNT(*) FILTER (WHERE hit IS NOT NULL)::int AS resolved,
        COUNT(*) FILTER (WHERE hit = true)::int AS hits
      FROM outcomes;
    `)) as unknown as Array<{ resolved: number; hits: number }>;
    const totalResolved = overallRows[0]?.resolved ?? 0;
    const hits = overallRows[0]?.hits ?? 0;
    const hitRate = totalResolved > 0 ? hits / totalResolved : 0;

    const brierRows = (await db.execute(sql`
      SELECT AVG(brier_score)::float AS brier
      FROM model_calibration
      WHERE brier_score IS NOT NULL AND n_resolved >= 10;
    `)) as unknown as Array<{ brier: number | null }>;

    const catRows = (await db.execute(sql`
      SELECT i.category::text AS category,
             COUNT(*) FILTER (WHERE o.hit IS NOT NULL)::int AS resolved,
             COUNT(*) FILTER (WHERE o.hit = true)::int AS hits
      FROM outcomes o
      JOIN insights i ON i.id = o.insight_id
      JOIN event_classifications ec ON ec.event_id = i.triggering_event_id
      WHERE o.hit IS NOT NULL
      GROUP BY i.category
      ORDER BY resolved DESC
      LIMIT 20;
    `)) as unknown as Array<{ category: string; resolved: number; hits: number }>;

    return {
      totalResolved,
      hits,
      hitRate,
      brierScore: brierRows[0]?.brier ?? null,
      byCategory: catRows.map((r) => ({
        category: r.category,
        nResolved: r.resolved,
        hits: r.hits,
        hitRate: r.resolved > 0 ? r.hits / r.resolved : 0,
      })),
    };
  }),

  recentResolved: publicProcedure
    .input(z.object({ filter: z.enum(["all", "hits", "misses"]).default("all"), limit: z.number().default(20) }))
    .query(async ({ input }): Promise<RecentResolvedRow[]> => {
      const filterClause =
        input.filter === "hits"
          ? sql`AND o.hit = true`
          : input.filter === "misses"
            ? sql`AND o.hit = false`
            : sql``;
      const rows = (await db.execute(sql`
        SELECT i.id AS insight_id,
               i.symbol,
               i.direction AS predicted_direction,
               o.realized_direction,
               o.hit,
               o.return_pct,
               o.resolved_at,
               i.calibrated_confidence,
               e.title AS event_title,
               ec.category AS category
        FROM outcomes o
        JOIN insights i ON i.id = o.insight_id
        LEFT JOIN events e ON e.id = i.triggering_event_id
        LEFT JOIN event_classifications ec ON ec.event_id = e.id
        WHERE o.resolved_at IS NOT NULL ${filterClause}
        ORDER BY o.resolved_at DESC
        LIMIT ${input.limit};
      `)) as unknown as Array<{
        insight_id: string;
        symbol: string;
        predicted_direction: string;
        realized_direction: string | null;
        hit: boolean | null;
        return_pct: number | null;
        resolved_at: Date | null;
        calibrated_confidence: number | null;
        event_title: string | null;
        category: string | null;
      }>;
      return rows.map((r) => ({
        insightId: r.insight_id,
        symbol: r.symbol,
        predictedDirection: r.predicted_direction,
        realizedDirection: r.realized_direction,
        hit: r.hit,
        returnPct: r.return_pct,
        resolvedAt: r.resolved_at,
        eventTitle: r.event_title,
        category: r.category,
        calibratedConfidence: r.calibrated_confidence,
      }));
    }),
});
