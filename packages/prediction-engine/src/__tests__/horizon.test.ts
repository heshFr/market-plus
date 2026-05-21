import { describe, it, expect } from "vitest";
import { resolveHorizonEnd } from "../horizon";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("resolveHorizonEnd (live calendar)", () => {
  it("intraday equity -> close of same trading day", async () => {
    const r = await resolveHorizonEnd({
      startUtc: new Date("2026-05-04T08:00:00Z"),
      horizon: "intraday", assetClass: "equity",
    });
    expect(r.toISOString()).toBe("2026-05-04T10:00:00.000Z");
  });

  it("short equity -> +5 trading days", async () => {
    const r = await resolveHorizonEnd({
      startUtc: new Date("2026-05-04T08:00:00Z"),
      horizon: "short", assetClass: "equity",
    });
    expect(r.toISOString().slice(0, 10)).toBe("2026-05-11");
    expect(r.toISOString().slice(11, 19)).toBe("10:00:00");
  });

  it("short commodity -> +5 calendar days", async () => {
    const r = await resolveHorizonEnd({
      startUtc: new Date("2026-05-04T08:00:00Z"),
      horizon: "short", assetClass: "commodity",
    });
    expect(r.toISOString().slice(0, 10)).toBe("2026-05-09");
    expect(r.toISOString().slice(11, 19)).toBe("18:00:00");
  });
});
