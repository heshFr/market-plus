import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type {
  ReasonerOutput, ClassifierOutput, MacroSnapshot, PrecedentMatch,
  PersistedInsight, AssetClass, Horizon,
} from "./types";

export interface PersistInput {
  eventId: string;
  symbol: string;
  assetClass: AssetClass;
  horizon: Horizon;
  classification: ClassifierOutput;
  reasoner: ReasonerOutput;
  rawConfidence: number;
  calibratedConfidence: number;
  calibrationBucketKey: string;
  modelUsed: string;
  totalLatencyMs: number;
  totalCostUsd: number;
  reasonerLatencyMs: number;
  classifierLatencyMs: number;
  precedents: PrecedentMatch[];
  macro: MacroSnapshot;
  horizonEndsAt: Date;
  priceAtPrediction: number | null;
}

function escapeSqlLiteral(s: string): string {
  return s.replace(/'/g, "''");
}

function uuidArrayLiteral(ids: string[]): string {
  if (ids.length === 0) return "ARRAY[]::uuid[]";
  return `ARRAY[${ids.map((id) => `'${escapeSqlLiteral(id)}'`).join(",")}]::uuid[]`;
}

function textArrayLiteral(items: string[]): string {
  if (items.length === 0) return "ARRAY[]::text[]";
  return `ARRAY[${items.map((s) => `'${escapeSqlLiteral(s)}'`).join(",")}]::text[]`;
}

export async function persistInsight(input: PersistInput): Promise<PersistedInsight> {
  const confLevel: "high" | "medium" | "low" =
    input.calibratedConfidence >= 0.7 ? "high"
    : input.calibratedConfidence >= 0.4 ? "medium"
    : "low";

  const stages = [
    { stage: "classifier", model: input.classification ? "groq-llama-3.3-70b" : null, ms: input.classifierLatencyMs },
    { stage: "retrieval", precedentCount: input.precedents.length, ms: 0 },
    { stage: "macro", asOf: input.macro.asOf.toISOString(), ms: 0 },
    { stage: "reasoner", model: input.modelUsed, ms: input.reasonerLatencyMs },
    { stage: "calibrator", bucket: input.calibrationBucketKey, ms: 0 },
  ];

  return db.transaction(async (tx) => {
    const insertedInsight = (await tx.execute(sql`
      INSERT INTO insights (
        symbol, triggering_event_id, direction, time_horizon,
        confidence_level, confidence_score,
        raw_confidence, calibrated_confidence, calibration_bucket_key, asset_class,
        explanation_beginner, explanation_expert,
        invalidation_conditions, historical_precedent,
        model_used, raw_response
      ) VALUES (
        ${input.symbol}, ${input.eventId}, ${input.reasoner.direction}, ${input.horizon},
        ${confLevel}, ${input.calibratedConfidence},
        ${input.rawConfidence}, ${input.calibratedConfidence}, ${input.calibrationBucketKey}, ${input.assetClass},
        ${input.reasoner.explanation_beginner}, ${input.reasoner.explanation_expert},
        ${input.reasoner.invalidation_conditions}, ${input.reasoner.historical_precedent},
        ${input.modelUsed}, ${JSON.stringify({ classifier: input.classification, reasoner: input.reasoner })}::jsonb
      )
      RETURNING id;
    `)) as unknown as { id: string }[];

    const insightId = insertedInsight[0]!.id;

    const insertedChain = (await tx.execute(sql`
      INSERT INTO prediction_chains (insight_id, stages, retrieved_precedents, macro_snapshot, total_latency_ms, total_cost_usd)
      VALUES (
        ${insightId},
        ${JSON.stringify(stages)}::jsonb,
        ${sql.raw(uuidArrayLiteral(input.precedents.map((p) => p.eventId)))},
        ${JSON.stringify(input.macro)}::jsonb,
        ${input.totalLatencyMs},
        ${input.totalCostUsd}
      )
      RETURNING id;
    `)) as unknown as { id: string }[];

    const insertedOutcome = (await tx.execute(sql`
      INSERT INTO outcomes (
        insight_id, symbol, predicted_direction, predicted_horizon, horizon_ends_at, price_at_prediction
      ) VALUES (
        ${insightId}, ${input.symbol}, ${input.reasoner.direction}, ${input.horizon},
        ${input.horizonEndsAt.toISOString()}, ${input.priceAtPrediction ?? 0}
      )
      RETURNING id;
    `)) as unknown as { id: string }[];

    return {
      insightId,
      outcomeId: insertedOutcome[0]!.id,
      predictionChainId: insertedChain[0]!.id,
      calibratedConfidence: input.calibratedConfidence,
      calibrationBucketKey: input.calibrationBucketKey,
      modelUsed: input.modelUsed,
      totalLatencyMs: input.totalLatencyMs,
      totalCostUsd: input.totalCostUsd,
    };
  });
}

export async function markEventClassified(eventId: string): Promise<void> {
  await db.execute(sql`
    UPDATE events SET classified_at = NOW() WHERE id = ${eventId};
  `);
}

export async function markEventDeepAnalyzed(eventId: string): Promise<void> {
  await db.execute(sql`
    UPDATE events SET deep_analyzed_at = NOW() WHERE id = ${eventId};
  `);
}

export async function persistClassification(args: {
  eventId: string;
  classification: ClassifierOutput;
  classifierModel: string;
  latencyMs: number;
}): Promise<void> {
  await db.execute(sql`
    INSERT INTO event_classifications (
      event_id, is_market_moving, classifier_confidence,
      implied_assets, implied_asset_class, urgency, classifier_model, latency_ms
    ) VALUES (
      ${args.eventId}, ${args.classification.is_market_moving}, ${args.classification.confidence},
      ${sql.raw(textArrayLiteral(args.classification.implied_assets))},
      ${args.classification.implied_asset_class}, ${args.classification.urgency},
      ${args.classifierModel}, ${args.latencyMs}
    )
    ON CONFLICT (event_id) DO UPDATE SET
      is_market_moving = EXCLUDED.is_market_moving,
      classifier_confidence = EXCLUDED.classifier_confidence,
      implied_assets = EXCLUDED.implied_assets,
      implied_asset_class = EXCLUDED.implied_asset_class,
      urgency = EXCLUDED.urgency,
      classifier_model = EXCLUDED.classifier_model,
      latency_ms = EXCLUDED.latency_ms;
  `);
}
