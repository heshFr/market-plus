import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { EventCategory, AssetClass, Horizon } from "./types";

export interface CalibrationInput {
  category: EventCategory;
  assetClass: AssetClass;
  horizon: Horizon;
  model: string;
  rawConfidence: number;
}

export interface CalibrationResult {
  bucketKey: string;
  calibratedConfidence: number;
  correctionApplied: number;
  nResolved: number;
  reason: "measured" | "uncertainty_discount" | "missing_bucket";
}

export function bucketKey(c: { category: string; assetClass: string; horizon: string; model: string }): string {
  return `${c.category}:${c.assetClass}:${c.horizon}:${c.model}`;
}

const CLAMP_MIN = 0.05;
const CLAMP_MAX = 0.95;
const N_THRESHOLD = 30;
const UNCERTAINTY_DISCOUNT = 0.7;

interface BucketRow {
  n_resolved: number;
  confidence_correction: number;
}

export async function calibrate(input: CalibrationInput): Promise<CalibrationResult> {
  const key = bucketKey(input);

  const rows = (await db.execute(sql`
    SELECT n_resolved, confidence_correction
    FROM model_calibration
    WHERE bucket_key = ${key}
    LIMIT 1;
  `)) as unknown as BucketRow[];

  const bucket = rows[0];

  if (!bucket) {
    return {
      bucketKey: key,
      calibratedConfidence: clamp(input.rawConfidence * UNCERTAINTY_DISCOUNT),
      correctionApplied: UNCERTAINTY_DISCOUNT,
      nResolved: 0,
      reason: "missing_bucket",
    };
  }

  if (bucket.n_resolved < N_THRESHOLD) {
    return {
      bucketKey: key,
      calibratedConfidence: clamp(input.rawConfidence * UNCERTAINTY_DISCOUNT),
      correctionApplied: UNCERTAINTY_DISCOUNT,
      nResolved: bucket.n_resolved,
      reason: "uncertainty_discount",
    };
  }

  return {
    bucketKey: key,
    calibratedConfidence: clamp(input.rawConfidence * bucket.confidence_correction),
    correctionApplied: bucket.confidence_correction,
    nResolved: bucket.n_resolved,
    reason: "measured",
  };
}

function clamp(v: number): number {
  return Math.max(CLAMP_MIN, Math.min(CLAMP_MAX, v));
}

export function calibrateSync(rawConfidence: number, bucket: BucketRow | null): {
  calibrated: number; correction: number; reason: CalibrationResult["reason"];
} {
  if (!bucket) return { calibrated: clamp(rawConfidence * UNCERTAINTY_DISCOUNT), correction: UNCERTAINTY_DISCOUNT, reason: "missing_bucket" };
  if (bucket.n_resolved < N_THRESHOLD) return { calibrated: clamp(rawConfidence * UNCERTAINTY_DISCOUNT), correction: UNCERTAINTY_DISCOUNT, reason: "uncertainty_discount" };
  return { calibrated: clamp(rawConfidence * bucket.confidence_correction), correction: bucket.confidence_correction, reason: "measured" };
}
