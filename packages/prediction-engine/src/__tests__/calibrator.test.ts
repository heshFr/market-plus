import { describe, it, expect } from "vitest";
import { bucketKey, calibrateSync } from "../calibrator";

describe("bucketKey", () => {
  it("produces canonical join", () => {
    expect(bucketKey({ category: "macro", assetClass: "equity", horizon: "short", model: "claude-opus-4-7" }))
      .toBe("macro:equity:short:claude-opus-4-7");
  });
});

describe("calibrateSync", () => {
  it("missing bucket -> 0.7 discount, clamped", () => {
    const r = calibrateSync(0.9, null);
    expect(r.reason).toBe("missing_bucket");
    expect(r.correction).toBe(0.7);
    expect(r.calibrated).toBeCloseTo(0.63, 2);
  });

  it("under-threshold bucket -> 0.7 discount", () => {
    const r = calibrateSync(0.8, { n_resolved: 20, confidence_correction: 1.4 });
    expect(r.reason).toBe("uncertainty_discount");
    expect(r.calibrated).toBeCloseTo(0.56, 2);
  });

  it("at-threshold bucket -> applies correction", () => {
    const r = calibrateSync(0.8, { n_resolved: 30, confidence_correction: 0.5 });
    expect(r.reason).toBe("measured");
    expect(r.calibrated).toBeCloseTo(0.4, 2);
  });

  it("clamps to upper 0.95", () => {
    const r = calibrateSync(1.0, { n_resolved: 100, confidence_correction: 1.4 });
    expect(r.calibrated).toBe(0.95);
  });

  it("clamps to lower 0.05", () => {
    const r = calibrateSync(0.01, { n_resolved: 100, confidence_correction: 0.5 });
    expect(r.calibrated).toBe(0.05);
  });
});
