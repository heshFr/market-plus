import { describe, it, expect } from "vitest";
import { computeRealizedDirection, computeReturnPct, isHit } from "../direction";

describe("computeRealizedDirection", () => {
  it("classifies up", () => expect(computeRealizedDirection(100, 102)).toBe("up"));
  it("classifies down", () => expect(computeRealizedDirection(100, 98)).toBe("down"));
  it("classifies flat under 0.3%", () => expect(computeRealizedDirection(100, 100.2)).toBe("flat"));
  it("classifies up well past threshold", () => {
    expect(computeRealizedDirection(100, 100.5)).toBe("up");
  });
  it("returns unclear for non-positive base price", () => {
    expect(computeRealizedDirection(0, 5)).toBe("unclear");
    expect(computeRealizedDirection(-1, 5)).toBe("unclear");
  });
});

describe("computeReturnPct", () => {
  it("positive return", () => expect(computeReturnPct(100, 105)).toBe(5));
  it("negative return", () => expect(computeReturnPct(100, 95)).toBe(-5));
  it("rounds to 4 decimals", () => expect(computeReturnPct(100, 100.12345)).toBe(0.1235));
  it("zero base price -> 0", () => expect(computeReturnPct(0, 5)).toBe(0));
});

describe("isHit", () => {
  it("up matches up", () => expect(isHit("up", "up")).toBe(true));
  it("down matches down", () => expect(isHit("down", "down")).toBe(true));
  it("up vs down -> miss", () => expect(isHit("up", "down")).toBe(false));
  it("unclear vs flat -> hit", () => expect(isHit("unclear", "flat")).toBe(true));
  it("unclear vs up -> miss", () => expect(isHit("unclear", "up")).toBe(false));
  it("up vs flat -> miss", () => expect(isHit("up", "flat")).toBe(false));
});
