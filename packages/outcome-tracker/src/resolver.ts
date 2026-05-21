import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { ResolutionResult } from "./types";
import { computeRealizedDirection, computeReturnPct, isHit } from "./direction";
import { fetchPriceAt } from "./price-fetch";
import { recomputeBucket } from "./calibration";

interface PendingRow {
  outcome_id: string;
  insight_id: string;
  symbol: string;
  predicted_direction: string;
  predicted_horizon: string;
  horizon_ends_at: Date;
  price_at_prediction: string;
  asset_class: string | null;
  bucket_key: string | null;
}

export interface ResolveSummary {
  attempted: number;
  resolved: number;
  failed: number;
  bucketsRecomputed: number;
  results: ResolutionResult[];
}

export async function resolveDue(opts: { batchSize?: number; now?: Date } = {}): Promise<ResolveSummary> {
  const batchSize = opts.batchSize ?? 100;
  const now = opts.now ?? new Date();

  const pending = (await db.execute(sql`
    SELECT
      o.id AS outcome_id,
      o.insight_id,
      o.symbol,
      o.predicted_direction,
      o.predicted_horizon,
      o.horizon_ends_at,
      o.price_at_prediction::text AS price_at_prediction,
      i.asset_class,
      i.calibration_bucket_key AS bucket_key
    FROM outcomes o
    JOIN insights i ON i.id = o.insight_id
    WHERE o.resolved_at IS NULL
      AND o.horizon_ends_at <= ${now.toISOString()}::timestamptz
    ORDER BY o.horizon_ends_at
    LIMIT ${batchSize};
  `)) as unknown as PendingRow[];

  const results: ResolutionResult[] = [];
  const bucketsToRecompute = new Set<string>();

  for (const row of pending) {
    const result = await resolveOne(row);
    results.push(result);
    if (result.resolved && row.bucket_key) bucketsToRecompute.add(row.bucket_key);
  }

  let bucketsRecomputed = 0;
  for (const key of bucketsToRecompute) {
    try {
      await recomputeBucket(key);
      bucketsRecomputed++;
    } catch (e) {
      console.error(`[resolver] recomputeBucket(${key}) failed:`, e);
    }
  }

  const resolved = results.filter((r) => r.resolved).length;
  return {
    attempted: results.length,
    resolved,
    failed: results.length - resolved,
    bucketsRecomputed,
    results,
  };
}

async function resolveOne(row: PendingRow): Promise<ResolutionResult> {
  const priceAtPrediction = Number(row.price_at_prediction);
  if (!isFinite(priceAtPrediction) || priceAtPrediction <= 0) {
    await db.execute(sql`
      UPDATE outcomes
      SET resolution_source = 'halted', resolved_at = NOW()
      WHERE id = ${row.outcome_id};
    `);
    return {
      outcomeId: row.outcome_id,
      resolved: true,
      realizedDirection: null,
      hit: null,
      returnPct: null,
      resolutionSource: "halted",
      error: "price_at_prediction was zero/negative; insight predates price-feed wiring",
    };
  }

  const lookup = await fetchPriceAt(row.symbol, row.horizon_ends_at);
  if (!lookup) {
    return {
      outcomeId: row.outcome_id,
      resolved: false,
      realizedDirection: null,
      hit: null,
      returnPct: null,
      resolutionSource: "cached",
      error: "no_price_available",
    };
  }

  const realized = computeRealizedDirection(priceAtPrediction, lookup.price);
  const returnPct = computeReturnPct(priceAtPrediction, lookup.price);
  const hit = isHit(row.predicted_direction as Parameters<typeof isHit>[0], realized);

  const updated = (await db.execute(sql`
    UPDATE outcomes
    SET price_at_horizon = ${lookup.price},
        realized_direction = ${realized},
        hit = ${hit},
        return_pct = ${returnPct},
        resolved_at = NOW(),
        resolution_source = ${lookup.source}
    WHERE id = ${row.outcome_id} AND resolved_at IS NULL
    RETURNING id;
  `)) as unknown as { id: string }[];

  if (updated.length === 0) {
    return {
      outcomeId: row.outcome_id,
      resolved: false,
      realizedDirection: null,
      hit: null,
      returnPct: null,
      resolutionSource: lookup.source,
      error: "already_resolved_by_another_worker",
    };
  }

  return {
    outcomeId: row.outcome_id,
    resolved: true,
    realizedDirection: realized,
    hit,
    returnPct,
    resolutionSource: lookup.source,
    error: null,
  };
}
