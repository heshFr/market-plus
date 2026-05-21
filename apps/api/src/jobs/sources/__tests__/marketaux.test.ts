import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { fetchMarketaux } from "../marketaux.js";
import { loadFixture, mockFetchOk, unmockFetch } from "./_helpers.js";

const ORIG = process.env.MARKETAUX_API_KEY;
beforeEach(() => { process.env.MARKETAUX_API_KEY = "test"; });
afterEach(() => { unmockFetch(); process.env.MARKETAUX_API_KEY = ORIG; });

describe("fetchMarketaux", () => {
  test("skips when key missing", async () => {
    delete process.env.MARKETAUX_API_KEY;
    expect(await fetchMarketaux()).toEqual([]);
  });

  test("parses India country feed and skips bad dates", async () => {
    mockFetchOk(loadFixture("marketaux-india.json"));
    const events = await fetchMarketaux();
    expect(events).toHaveLength(2);
    expect(events.every((e) => e.regions[0] === "in")).toBe(true);
    expect(events.find((e) => e.title.startsWith("Bad date"))).toBeUndefined();
  });
});
