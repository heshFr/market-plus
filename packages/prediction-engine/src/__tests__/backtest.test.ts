import { describe, expect, test } from "vitest";
import {
  computeBucketStats,
  tier1HitRate,
  csvHeader,
  csvRow,
  type BacktestRow,
} from "../scripts/backtest.js";

function row(overrides: Partial<BacktestRow> = {}): BacktestRow {
  return {
    event_id: "e1",
    insight_id: "i1",
    symbol: "RELIANCE",
    category: "macro",
    asset_class: "equity",
    predicted_direction: "up",
    predicted_horizon: "intraday",
    raw_confidence: 0.7,
    calibrated_confidence: 0.6,
    realized_direction: "up",
    hit: true,
    return_pct: 1.2,
    resolved_at: "2026-05-20T08:00:00Z",
    ...overrides,
  };
}

describe("csvHeader / csvRow", () => {
  test("header lists 13 columns", () => {
    expect(csvHeader().split(",").length).toBe(13);
  });
  test("row serialises a sample row", () => {
    const out = csvRow(row());
    expect(out).toContain("RELIANCE");
    expect(out).toContain("macro");
    expect(out).toContain("true");
  });
  test("row escapes commas + quotes", () => {
    const out = csvRow(row({ symbol: 'A,"B' }));
    expect(out).toContain('"A,""B"');
  });
  test("null values render empty", () => {
    const out = csvRow(row({ hit: null, return_pct: null }));
    expect(out.split(",").slice(10, 12).join(",")).toBe(",");
  });
});

describe("computeBucketStats", () => {
  test("groups by category:asset_class:horizon", () => {
    const stats = computeBucketStats([
      row({ category: "macro", asset_class: "equity", predicted_horizon: "intraday" }),
      row({ category: "macro", asset_class: "equity", predicted_horizon: "intraday", hit: false }),
      row({ category: "earnings", asset_class: "equity", predicted_horizon: "short" }),
    ]);
    expect(stats).toHaveLength(2);
    const macro = stats.find((s) => s.bucketKey === "macro:equity:intraday");
    expect(macro).toBeDefined();
    expect(macro!.n).toBe(2);
    expect(macro!.hits).toBe(1);
    expect(macro!.hitRate).toBe(0.5);
  });

  test("skips rows where hit is null (halted/unresolved)", () => {
    const stats = computeBucketStats([
      row({ hit: null }),
      row({ hit: true }),
    ]);
    expect(stats[0]!.n).toBe(1);
  });

  test("computes Brier score = mean((conf - realized)^2)", () => {
    const stats = computeBucketStats([
      row({ calibrated_confidence: 0.8, hit: true }), // (0.8 - 1)^2 = 0.04
      row({ calibrated_confidence: 0.8, hit: false }), // (0.8 - 0)^2 = 0.64
    ]);
    expect(stats[0]!.brier).toBeCloseTo((0.04 + 0.64) / 2, 3);
  });

  test("falls back to raw_confidence when calibrated is null", () => {
    const stats = computeBucketStats([
      row({ raw_confidence: 0.5, calibrated_confidence: null, hit: true }),
    ]);
    expect(stats[0]!.avgConfidence).toBeCloseTo(0.5, 3);
  });
});

describe("tier1HitRate", () => {
  test("only counts Tier-1 categories", () => {
    const stats = computeBucketStats([
      row({ category: "macro", hit: true }),
      row({ category: "macro", hit: true }),
      row({ category: "earnings", hit: false }),
      row({ category: "noise", hit: true }), // not tier-1
    ]);
    const result = tier1HitRate(stats);
    expect(result.n).toBe(3);
    expect(result.hits).toBe(2);
    expect(result.hitRate).toBeCloseTo(2 / 3, 3);
  });

  test("returns 0 for empty input", () => {
    expect(tier1HitRate([])).toEqual({ n: 0, hits: 0, hitRate: 0 });
  });
});
