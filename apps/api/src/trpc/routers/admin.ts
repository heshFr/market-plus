import { router, publicProcedure } from "../init.js";
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";

export interface SourceHealth {
  source: string;
  events24h: number;
  events1h: number;
  lastEventAt: Date | null;
  avgLagMs: number | null;
  classified24h: number;
  deepAnalyzed24h: number;
}

export interface CalibrationBucket {
  bucketKey: string;
  category: string;
  assetClass: string;
  horizon: string;
  model: string;
  nResolved: number;
  nHits: number;
  hitRate: number;
  brierScore: number | null;
  confidenceCorrection: number;
  lastUpdated: Date | null;
}

export interface CostRow {
  day: string;
  totalCostUsd: number;
  nInsights: number;
  avgLatencyMs: number;
}

export const adminRouter = router({
  sources: publicProcedure.query(async (): Promise<SourceHealth[]> => {
    const rows = (await db.execute(sql`
      SELECT
        source,
        COUNT(*) FILTER (WHERE detected_at > NOW() - INTERVAL '24 hours')::int AS events24h,
        COUNT(*) FILTER (WHERE detected_at > NOW() - INTERVAL '1 hour')::int AS events1h,
        MAX(detected_at) AS last_event_at,
        AVG(ingestion_lag_ms) FILTER (WHERE ingestion_lag_ms IS NOT NULL)::int AS avg_lag_ms,
        COUNT(*) FILTER (WHERE classified_at IS NOT NULL AND detected_at > NOW() - INTERVAL '24 hours')::int AS classified24h,
        COUNT(*) FILTER (WHERE deep_analyzed_at IS NOT NULL AND detected_at > NOW() - INTERVAL '24 hours')::int AS deep_analyzed24h
      FROM events
      GROUP BY source
      ORDER BY events24h DESC;
    `)) as unknown as Array<{
      source: string;
      events24h: number;
      events1h: number;
      last_event_at: Date | null;
      avg_lag_ms: number | null;
      classified24h: number;
      deep_analyzed24h: number;
    }>;
    return rows.map((r) => ({
      source: r.source,
      events24h: r.events24h,
      events1h: r.events1h,
      lastEventAt: r.last_event_at,
      avgLagMs: r.avg_lag_ms,
      classified24h: r.classified24h,
      deepAnalyzed24h: r.deep_analyzed24h,
    }));
  }),

  calibration: publicProcedure.query(async (): Promise<CalibrationBucket[]> => {
    const rows = (await db.execute(sql`
      SELECT bucket_key, category, asset_class, horizon, model,
             n_resolved, n_hits, hit_rate, brier_score, confidence_correction, last_updated
      FROM model_calibration
      ORDER BY n_resolved DESC, bucket_key ASC
      LIMIT 100;
    `)) as unknown as Array<{
      bucket_key: string;
      category: string;
      asset_class: string;
      horizon: string;
      model: string;
      n_resolved: number;
      n_hits: number;
      hit_rate: number;
      brier_score: number | null;
      confidence_correction: number;
      last_updated: Date | null;
    }>;
    return rows.map((r) => ({
      bucketKey: r.bucket_key,
      category: r.category,
      assetClass: r.asset_class,
      horizon: r.horizon,
      model: r.model,
      nResolved: r.n_resolved,
      nHits: r.n_hits,
      hitRate: r.hit_rate,
      brierScore: r.brier_score,
      confidenceCorrection: r.confidence_correction,
      lastUpdated: r.last_updated,
    }));
  }),

  costs: publicProcedure.query(async (): Promise<CostRow[]> => {
    const rows = (await db.execute(sql`
      SELECT
        DATE(pc.created_at)::text AS day,
        COALESCE(SUM(pc.total_cost_usd), 0)::float AS total_cost_usd,
        COUNT(pc.id)::int AS n_insights,
        COALESCE(AVG(pc.total_latency_ms), 0)::int AS avg_latency_ms
      FROM prediction_chains pc
      WHERE pc.created_at > NOW() - INTERVAL '14 days'
      GROUP BY day
      ORDER BY day DESC;
    `)) as unknown as Array<{
      day: string;
      total_cost_usd: number;
      n_insights: number;
      avg_latency_ms: number;
    }>;
    return rows.map((r) => ({
      day: r.day,
      totalCostUsd: r.total_cost_usd,
      nInsights: r.n_insights,
      avgLatencyMs: r.avg_latency_ms,
    }));
  }),
});
