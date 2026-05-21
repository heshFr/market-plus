import { describe, it, expect } from "vitest";
import { preFilter } from "../pre-filter";

function ev(over: Partial<{ severity: string; categories: string[]; rawPayload: unknown }> = {}) {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    source: "test",
    sourceId: null,
    title: "t",
    summary: null,
    url: null,
    regions: [],
    categories: over.categories ?? [],
    severity: over.severity ?? "medium",
    rawPayload: over.rawPayload ?? null,
    occurredAt: new Date(),
    detectedAt: new Date(),
    processedAt: null,
    classifiedAt: null,
    deepAnalyzedAt: null,
    ingestionLagMs: null,
    isScheduled: false,
    parentEventId: null,
  } as Parameters<typeof preFilter>[0];
}

describe("preFilter", () => {
  it("rejects low severity with no keep categories", () => {
    const r = preFilter(ev({ severity: "low", categories: ["entertainment"] }));
    expect(r).toEqual({ pass: false, reason: "low_severity" });
  });

  it("keeps low severity when category is in always-keep set", () => {
    expect(preFilter(ev({ severity: "low", categories: ["regulatory"] })).pass).toBe(true);
  });

  it("rejects non-english", () => {
    const r = preFilter(ev({ rawPayload: { language: "Spanish" } }));
    expect(r.pass).toBe(false);
    expect(r.reason).toBe("non_english");
  });

  it("passes a normal high-severity macro event", () => {
    expect(preFilter(ev({ severity: "high", categories: ["macro"] })).pass).toBe(true);
  });
});
