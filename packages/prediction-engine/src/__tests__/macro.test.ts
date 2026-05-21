import { describe, it, expect } from "vitest";
import { macroSnapshot } from "../macro";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("macroSnapshot (live DB)", () => {
  it("returns a typed snapshot with all keys", async () => {
    const m = await macroSnapshot();
    expect(m).toHaveProperty("nifty50");
    expect(m).toHaveProperty("bankNifty");
    expect(m).toHaveProperty("inrUsd");
    expect(m.asOf).toBeInstanceOf(Date);
    for (const k of ["nifty50","bankNifty","indiaVix","inrUsd","brent","goldXau","rbiRepo","gsec10y"] as const) {
      const v = m[k];
      expect(v === null || typeof v === "number").toBe(true);
    }
  });
});
