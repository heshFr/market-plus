import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { CalibrationUpdate } from "./types";
import {
  CALIBRATION_WINDOW_DAYS,
  CALIBRATION_MAX_ROWS,
  CORRECTION_CLAMP,
} from "./types";

interface ResolvedRow {
  hit: boolean | null;
  raw_confidence: number;
  calibrated_confidence: number;
}

export function computeCorrection(rows: ResolvedRow[]): {
  nResolved: number;
  nHits: number;
  hitRate: number;
  brierScore: number;
  correction: number;
} {
  const n = rows.length;
  if (n === 0) {
    return { nResolved: 0, nHits: 0, hitRate: 0, brierScore: 0, correction: 1 };
  }
  const hits = rows.filter((r) => r.hit === true).length;
  const hitRate = hits / n;
  const brier = mean(rows.map((r) => {
    const conf = r.calibrated_confidence;
    const realized = r.hit ? 1 : 0;
    return (conf - realized) ** 2;
  }));
  const avgConfidence = mean(rows.map((r) => r.raw_confidence));

  let correction = 1;
  if (avgConfidence > 0) {
    correction = (hits + 2) / (avgConfidence * n + 4);
  }
  correction = Math.max(CORRECTION_CLAMP.lo, Math.min(CORRECTION_CLAMP.hi, correction));

  return { nResolved: n, nHits: hits, hitRate, brierScore: brier, correction };
}

function mean(xs: number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

interface BucketParts {
  category: string;
  assetClass: string;
  horizon: string;
  model: string;
}

export function parseBucketKey(key: string): BucketParts | null {
  const parts = key.split(":");
  if (parts.length !== 4) return null;
  return { category: parts[0]!, assetClass: parts[1]!, horizon: parts[2]!, model: parts[3]! };
}

export async function recomputeBucket(bucketKey: string): Promise<CalibrationUpdate | null> {
  const parts = parseBucketKey(bucketKey);
  if (!parts) return null;

  const rows = (await db.execute(sql`
    SELECT o.hit,
           i.raw_confidence::float AS raw_confidence,
           i.calibrated_confidence::float AS calibrated_confidence
    FROM outcomes o
    JOIN insights i ON i.id = o.insight_id
    WHERE i.calibration_bucket_key = ${bucketKey}
      AND o.resolved_at IS NOT NULL
      AND o.hit IS NOT NULL
      AND o.resolved_at >= NOW() - (${CALIBRATION_WINDOW_DAYS} || ' days')::interval
    ORDER BY o.resolved_at DESC
    LIMIT ${CALIBRATION_MAX_ROWS};
  `)) as unknown as ResolvedRow[];

  const stats = computeCorrection(rows);

  await db.execute(sql`
    INSERT INTO model_calibration (
      bucket_key, category, asset_class, horizon, model,
      n_predictions, n_resolved, n_hits, hit_rate, brier_score,
      confidence_correction, window_days, last_updated
    ) VALUES (
      ${bucketKey}, ${parts.category}, ${parts.assetClass}, ${parts.horizon}, ${parts.model},
      ${stats.nResolved}, ${stats.nResolved}, ${stats.nHits}, ${stats.hitRate}, ${stats.brierScore},
      ${stats.correction}, ${CALIBRATION_WINDOW_DAYS}, NOW()
    )
    ON CONFLICT (bucket_key) DO UPDATE SET
      n_predictions = EXCLUDED.n_predictions,
      n_resolved = EXCLUDED.n_resolved,
      n_hits = EXCLUDED.n_hits,
      hit_rate = EXCLUDED.hit_rate,
      brier_score = EXCLUDED.brier_score,
      confidence_correction = EXCLUDED.confidence_correction,
      window_days = EXCLUDED.window_days,
      last_updated = NOW();
  `);

  return {
    bucketKey,
    nResolved: stats.nResolved,
    nHits: stats.nHits,
    hitRate: stats.hitRate,
    brierScore: stats.brierScore,
    confidenceCorrection: stats.correction,
  };
}
