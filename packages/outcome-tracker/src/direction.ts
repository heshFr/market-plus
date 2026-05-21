import type { Direction } from "./types";
import { FLAT_THRESHOLD_PCT } from "./types";

export function computeRealizedDirection(priceAtPrediction: number, priceAtHorizon: number): Direction {
  if (priceAtPrediction <= 0) return "unclear";
  const returnPct = ((priceAtHorizon - priceAtPrediction) / priceAtPrediction) * 100;
  if (Math.abs(returnPct) < FLAT_THRESHOLD_PCT) return "flat";
  return returnPct > 0 ? "up" : "down";
}

export function computeReturnPct(priceAtPrediction: number, priceAtHorizon: number): number {
  if (priceAtPrediction <= 0) return 0;
  return Number((((priceAtHorizon - priceAtPrediction) / priceAtPrediction) * 100).toFixed(4));
}

export function isHit(predicted: Direction, realized: Direction): boolean {
  if (predicted === "unclear") return realized === "flat";
  return predicted === realized;
}
