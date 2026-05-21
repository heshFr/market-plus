import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { fetchGNews } from "../gnews.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

const ORIG_KEY = process.env.GNEWS_API_KEY;

beforeEach(() => {
  process.env.GNEWS_API_KEY = "test-key";
});
afterEach(() => {
  unmockFetch();
  process.env.GNEWS_API_KEY = ORIG_KEY;
});

describe("fetchGNews", () => {
  test("returns empty when key missing", async () => {
    delete process.env.GNEWS_API_KEY;
    const events = await fetchGNews();
    expect(events).toEqual([]);
  });

  test("parses articles across 4 queries", async () => {
    const body = loadFixture("gnews-search.json");
    mockFetchSequence([{ body }, { body }, { body }, { body }]);
    const events = await fetchGNews();
    // 2 valid articles × 4 queries = 8 (article without url is skipped)
    expect(events).toHaveLength(8);
    expect(events[0]?.source).toBe("gnews");
    // RBI title → India region
    const rbi = events.find((e) => e.title.includes("RBI"));
    expect(rbi?.regions).toEqual(["in"]);
    // Brent → global
    const brent = events.find((e) => e.title.includes("Brent"));
    expect(brent?.regions).toEqual(["global"]);
    expect(rbi?.categories).toContain("macro");
    expect(brent?.categories).toContain("commodity");
  });

  test("skips article when publishedAt is invalid", async () => {
    const broken = JSON.parse(loadFixture("gnews-search.json"));
    broken.articles[0].publishedAt = "not-a-date";
    const empty = JSON.stringify({ articles: [] });
    mockFetchSequence([
      { body: JSON.stringify(broken) },
      { body: empty },
      { body: empty },
      { body: empty },
    ]);
    const events = await fetchGNews();
    expect(events.find((e) => e.title.startsWith("RBI"))).toBeUndefined();
  });
});
