import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchPriceFromFinnhub } from "../price-fetch";

const ORIG_FETCH = globalThis.fetch;
const ORIG_KEY = process.env.FINNHUB_API_KEY;

beforeEach(() => { process.env.FINNHUB_API_KEY = "test-key"; });
afterEach(() => { globalThis.fetch = ORIG_FETCH; process.env.FINNHUB_API_KEY = ORIG_KEY; });

describe("fetchPriceFromFinnhub", () => {
  it("returns null when API key missing", async () => {
    delete process.env.FINNHUB_API_KEY;
    const r = await fetchPriceFromFinnhub("RELIANCE", new Date());
    expect(r).toBeNull();
  });

  it("returns null on non-ok response", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 }) as typeof fetch;
    const r = await fetchPriceFromFinnhub("RELIANCE", new Date());
    expect(r).toBeNull();
  });

  it("returns null on bad payload", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true, json: () => Promise.resolve({ s: "no_data" })
    }) as typeof fetch;
    const r = await fetchPriceFromFinnhub("RELIANCE", new Date());
    expect(r).toBeNull();
  });

  it("picks the bar closest to asOf", async () => {
    const asOf = new Date("2026-05-04T10:00:00Z");
    const targetSec = Math.floor(asOf.getTime() / 1000);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        s: "ok",
        c: [100, 110, 120],
        t: [targetSec - 7200, targetSec - 100, targetSec + 86400],
      }),
    }) as typeof fetch;
    const r = await fetchPriceFromFinnhub("RELIANCE", asOf);
    expect(r?.price).toBe(110);
    expect(r?.source).toBe("finnhub");
  });
});
