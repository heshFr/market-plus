import { describe, it, expect } from "vitest";
import { computeCorrection, parseBucketKey } from "../calibration";

describe("parseBucketKey", () => {
  it("splits the canonical 4-part key", () => {
    expect(parseBucketKey("macro:equity:short:claude-opus-4-7")).toEqual({
      category: "macro", assetClass: "equity", horizon: "short", model: "claude-opus-4-7",
    });
  });
  it("returns null for malformed key", () => {
    expect(parseBucketKey("only:three:parts")).toBeNull();
    expect(parseBucketKey("")).toBeNull();
  });
});

describe("computeCorrection", () => {
  it("empty rows -> correction 1, all zeros", () => {
    const r = computeCorrection([]);
    expect(r).toEqual({ nResolved: 0, nHits: 0, hitRate: 0, brierScore: 0, correction: 1 });
  });

  it("perfect calibration: 7/10 hits with avg confidence 0.7 -> correction near 1", () => {
    const rows = [
      ...Array(7).fill({ hit: true, raw_confidence: 0.7, calibrated_confidence: 0.7 }),
      ...Array(3).fill({ hit: false, raw_confidence: 0.7, calibrated_confidence: 0.7 }),
    ];
    const r = computeCorrection(rows);
    expect(r.hitRate).toBe(0.7);
    expect(r.correction).toBeCloseTo(0.818, 2);
  });

  it("over-confident model: 5/10 hits at 0.9 confidence -> correction below 1", () => {
    const rows = [
      ...Array(5).fill({ hit: true, raw_confidence: 0.9, calibrated_confidence: 0.9 }),
      ...Array(5).fill({ hit: false, raw_confidence: 0.9, calibrated_confidence: 0.9 }),
    ];
    const r = computeCorrection(rows);
    expect(r.correction).toBeCloseTo(0.538, 2);
    expect(r.correction).toBeLessThan(1);
  });

  it("under-confident model: 9/10 hits at 0.5 confidence -> correction above 1", () => {
    const rows = [
      ...Array(9).fill({ hit: true, raw_confidence: 0.5, calibrated_confidence: 0.5 }),
      ...Array(1).fill({ hit: false, raw_confidence: 0.5, calibrated_confidence: 0.5 }),
    ];
    const r = computeCorrection(rows);
    expect(r.correction).toBeCloseTo(1.222, 2);
    expect(r.correction).toBeGreaterThan(1);
  });

  it("clamps correction to upper bound 1.4", () => {
    const rows = Array(50).fill({ hit: true, raw_confidence: 0.1, calibrated_confidence: 0.1 });
    const r = computeCorrection(rows);
    expect(r.correction).toBe(1.4);
  });

  it("clamps correction to lower bound 0.4", () => {
    const rows = Array(50).fill({ hit: false, raw_confidence: 0.9, calibrated_confidence: 0.9 });
    const r = computeCorrection(rows);
    expect(r.correction).toBe(0.4);
  });

  it("brier score is squared error vs realized", () => {
    const rows = [
      { hit: true, raw_confidence: 1.0, calibrated_confidence: 1.0 },
      { hit: false, raw_confidence: 0.0, calibrated_confidence: 0.0 },
      { hit: true, raw_confidence: 0.5, calibrated_confidence: 0.5 },
      { hit: false, raw_confidence: 0.5, calibrated_confidence: 0.5 },
    ];
    const r = computeCorrection(rows);
    expect(r.brierScore).toBeCloseTo(0.125, 4);
  });
});
