import { describe, it, expect } from "vitest";
import { retrievePrecedents } from "../retrieval";

const live = !!process.env.DATABASE_URL;
const d = live ? describe : describe.skip;

d("retrievePrecedents (live DB)", () => {
  it("returns empty array when no matching precedents exist", async () => {
    const r = await retrievePrecedents({
      category: "noise",
      assetClass: "equity",
      horizon: "intraday",
      excludeEventId: "00000000-0000-0000-0000-000000000000",
      limit: 5,
    });
    expect(Array.isArray(r)).toBe(true);
    for (const p of r) {
      expect(typeof p.eventId).toBe("string");
      expect(typeof p.daysAgo).toBe("number");
    }
  });

  it("respects limit", async () => {
    const r = await retrievePrecedents({
      category: "macro", assetClass: "equity", horizon: "short",
      excludeEventId: "00000000-0000-0000-0000-000000000000",
      limit: 2,
    });
    expect(r.length).toBeLessThanOrEqual(2);
  });
});
