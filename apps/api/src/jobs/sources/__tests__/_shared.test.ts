import { describe, expect, test } from "vitest";
import {
  inferIndiaRelevance,
  inferCategories,
  inferSeverity,
} from "../_shared.js";

describe("inferIndiaRelevance", () => {
  test("matches Indian keywords case-insensitively", () => {
    expect(inferIndiaRelevance("RBI hikes repo rate")).toBe(true);
    expect(inferIndiaRelevance("Nifty closes higher")).toBe(true);
    expect(inferIndiaRelevance("Reliance Industries Q2 results")).toBe(true);
    expect(inferIndiaRelevance("Mumbai monsoon disrupts trading")).toBe(true);
  });
  test("returns false for unrelated news", () => {
    expect(inferIndiaRelevance("Fed signals two rate cuts in 2026")).toBe(false);
    expect(inferIndiaRelevance("Apple announces buyback")).toBe(false);
  });
  test("uses both title and summary", () => {
    expect(inferIndiaRelevance("Markets dip", "Sensex falls 200 points")).toBe(true);
  });
});

describe("inferCategories", () => {
  test("detects macro keywords", () => {
    expect(inferCategories("RBI cuts repo rate")).toContain("macro");
    expect(inferCategories("CPI inflation eases")).toContain("macro");
  });
  test("detects earnings", () => {
    expect(inferCategories("TCS Q2 earnings beat estimates")).toContain("earnings");
  });
  test("detects regulatory", () => {
    expect(inferCategories("SEBI imposes fine on broker")).toContain("regulatory");
  });
  test("detects commodity for crude/oil/Brent", () => {
    expect(inferCategories("Brent crude crosses $90")).toContain("commodity");
  });
  test("detects geopolitical", () => {
    expect(inferCategories("Israel-Iran tensions escalate")).toContain("geopolitical");
  });
  test("falls back to macro when nothing matches", () => {
    expect(inferCategories("Random headline about weather")).toEqual(["macro"]);
  });
  test("returns multiple categories for compound headlines", () => {
    const cats = inferCategories("RBI policy meeting amid Brent crude surge");
    expect(cats).toContain("macro");
    expect(cats).toContain("commodity");
  });
});

describe("inferSeverity", () => {
  test("returns critical for breaking/crash/war keywords", () => {
    expect(inferSeverity("BREAKING: market crash underway")).toBe("critical");
    expect(inferSeverity("Israel attack escalates")).toBe("critical");
  });
  test("returns high for policy/earnings keywords", () => {
    expect(inferSeverity("RBI rate hike of 25bp")).toBe("high");
    expect(inferSeverity("Q2 earnings released")).toBe("high");
  });
  test("returns medium otherwise", () => {
    expect(inferSeverity("Sensex closes slightly higher")).toBe("medium");
  });
});
