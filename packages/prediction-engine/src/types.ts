export type Direction = "up" | "down" | "unclear";
export type Horizon = "intraday" | "short" | "medium" | "long";
export type ConfidenceLevel = "high" | "medium" | "low";
export type Urgency = "breaking" | "hot" | "normal";
export type AssetClass = "equity" | "index" | "fx" | "commodity";
export type EventCategory =
  | "geopolitical" | "earnings" | "macro" | "corp_action"
  | "regulatory" | "commodity" | "currency" | "noise";

export interface ClassifierOutput {
  is_market_moving: boolean;
  urgency: Urgency;
  category: EventCategory;
  implied_assets: string[];      // INDIA universe symbols
  implied_asset_class: AssetClass | null;
  confidence: number;            // 0..1
}

export interface MacroSnapshot {
  nifty50: number | null;
  bankNifty: number | null;
  indiaVix: number | null;
  inrUsd: number | null;
  brent: number | null;
  goldXau: number | null;
  rbiRepo: number | null;
  gsec10y: number | null;
  asOf: Date;
}

export interface PrecedentMatch {
  eventId: string;
  eventTitle: string;
  predictedDirection: Direction;
  realizedDirection: Direction | null;
  hit: boolean | null;
  returnPct: number | null;
  daysAgo: number;
}

export interface ReasonerOutput {
  direction: Direction;
  time_horizon: Horizon;
  raw_confidence: number;        // 0..1, pre-calibration
  explanation_beginner: string;
  explanation_expert: string;
  invalidation_conditions: string;
  historical_precedent: string;
  causal_chain: string[];
  precedent_support: string;
  second_order: { symbol: string; direction: Direction; reason: string }[];
}

export interface PersistedInsight {
  insightId: string;
  outcomeId: string;
  predictionChainId: string;
  calibratedConfidence: number;
  calibrationBucketKey: string;
  modelUsed: string;
  totalLatencyMs: number;
  totalCostUsd: number;
}

export interface ProcessResult {
  eventId: string;
  classified: boolean;
  classification: ClassifierOutput | null;
  insights: PersistedInsight[];
  totalLatencyMs: number;
}

export const FORBIDDEN_WORDS = ["buy", "sell", "invest in", "recommend"] as const;
