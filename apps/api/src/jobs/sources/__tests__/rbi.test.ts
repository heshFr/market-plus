import { afterEach, describe, expect, test } from "vitest";
import { fetchRbi } from "../rbi.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchRbi", () => {
  test("tags every event as macro + regulatory", async () => {
    mockFetchSequence([
      { body: loadFixture("rbi-press.rss.xml") },
      { body: loadFixture("rbi-press.rss.xml") },
    ]);
    const events = await fetchRbi();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.source === "rbi")).toBe(true);
    expect(events.every((e) => e.categories.includes("macro"))).toBe(true);
    expect(events.every((e) => e.categories.includes("regulatory"))).toBe(true);
  });
});
