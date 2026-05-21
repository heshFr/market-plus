export type Direction = "up" | "down" | "unclear" | "flat";
export type Horizon = "intraday" | "short" | "medium" | "long";
export type AssetClass = "equity" | "index" | "fx" | "commodity";
export type ResolutionSource = "nse" | "finnhub" | "cached" | "halted";

export interface PendingOutcomeRow {
  id: string;
  insightId: string;
  symbol: string;
  predictedDirection: Direction;
  predictedHorizon: Horizon;
  horizonEndsAt: Date;
  priceAtPrediction: number;
  assetClass: AssetClass;
  category: string;
  model: string;
  rawConfidence: number;
}

export interface ResolutionResult {
  outcomeId: string;
  resolved: boolean;
  realizedDirection: Direction | null;
  hit: boolean | null;
  returnPct: number | null;
  resolutionSource: ResolutionSource;
  error: string | null;
}

export interface CalibrationUpdate {
  bucketKey: string;
  nResolved: number;
  nHits: number;
  hitRate: number;
  brierScore: number;
  confidenceCorrection: number;
}

export interface PriceLookup {
  symbol: string;
  ts: Date;
  price: number;
  source: ResolutionSource;
}

export const FLAT_THRESHOLD_PCT = 0.3;
export const CALIBRATION_WINDOW_DAYS = 90;
export const CALIBRATION_MAX_ROWS = 200;
export const CALIBRATION_MIN_N = 30;
export const CORRECTION_CLAMP = { lo: 0.4, hi: 1.4 } as const;
