import { afterEach, describe, expect, test } from "vitest";
import { fetchSebi } from "../sebi.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchSebi", () => {
  test("tags every event as regulatory + high severity", async () => {
    mockFetchSequence([{ body: loadFixture("sebi-rss.xml") }]);
    const events = await fetchSebi();
    expect(events).toHaveLength(2);
    expect(events.every((e) => e.source === "sebi")).toBe(true);
    expect(events.every((e) => e.categories.includes("regulatory"))).toBe(true);
    expect(events.every((e) => e.severity === "high")).toBe(true);
  });
});
