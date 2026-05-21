import { afterEach, describe, expect, test } from "vitest";
import { fetchNseCorp } from "../nse-corp.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchNseCorp", () => {
  test("parses both moneycontrol feeds and tags as corp_action", async () => {
    mockFetchSequence([
      { body: loadFixture("moneycontrol-results.rss.xml") },
      { body: loadFixture("moneycontrol-buzzing.rss.xml") },
    ]);
    const events = await fetchNseCorp();
    expect(events).toHaveLength(4); // 2 + 2 (Invalid item skipped)
    expect(events.every((e) => e.source === "nse_corp")).toBe(true);
    expect(events.every((e) => e.regions.includes("in"))).toBe(true);
    expect(events.every((e) => e.categories.includes("corp_action"))).toBe(true);
  });
});
