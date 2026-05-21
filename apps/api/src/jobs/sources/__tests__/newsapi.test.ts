import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { fetchNewsApi } from "../newsapi.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

const ORIG = process.env.NEWSAPI_KEY;
beforeEach(() => { process.env.NEWSAPI_KEY = "test"; });
afterEach(() => { unmockFetch(); process.env.NEWSAPI_KEY = ORIG; });

describe("fetchNewsApi", () => {
  test("skips when key missing", async () => {
    delete process.env.NEWSAPI_KEY;
    expect(await fetchNewsApi()).toEqual([]);
  });

  test("parses across 4 queries, skips missing-url articles", async () => {
    const body = loadFixture("newsapi-everything.json");
    mockFetchSequence([{ body }, { body }, { body }, { body }]);
    const events = await fetchNewsApi();
    // 2 valid per query × 4 = 8
    expect(events).toHaveLength(8);
    expect(events.find((e) => e.title.startsWith("Missing"))).toBeUndefined();
    const india = events.find((e) => e.title.includes("HDFC"));
    expect(india?.regions).toEqual(["in"]);
  });
});
