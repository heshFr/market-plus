import { afterEach, describe, expect, test } from "vitest";
import { fetchReddit } from "../reddit.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchReddit", () => {
  test("returns posts above MIN_SCORE only", async () => {
    const body = loadFixture("reddit-listing.json");
    // 3 subreddits in the adapter
    mockFetchSequence([{ body }, { body }, { body }]);
    const events = await fetchReddit();
    // 2 posts above score 10 × 3 subs = 6
    expect(events).toHaveLength(6);
    expect(events.find((e) => e.title.includes("Random low-quality"))).toBeUndefined();
    expect(events[0]?.source).toBe("reddit");
    expect(events[0]?.url).toContain("reddit.com");
  });
});
