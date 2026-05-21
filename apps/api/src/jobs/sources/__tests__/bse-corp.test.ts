import { afterEach, describe, expect, test } from "vitest";
import { fetchBseCorp } from "../bse-corp.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchBseCorp", () => {
  test("parses BSE notices + buzzing feed", async () => {
    mockFetchSequence([
      { body: loadFixture("bse-notices.rss.xml") },
      { body: loadFixture("moneycontrol-buzzing.rss.xml") },
    ]);
    const events = await fetchBseCorp();
    expect(events).toHaveLength(4); // 2 + 2
    expect(events.every((e) => e.source === "bse_corp")).toBe(true);
    expect(events.every((e) => e.categories.includes("corp_action"))).toBe(true);
  });
});
