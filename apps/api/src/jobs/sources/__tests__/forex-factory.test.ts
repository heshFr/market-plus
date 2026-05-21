import { afterEach, describe, expect, test } from "vitest";
import { fetchForexFactory } from "../forex-factory.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchForexFactory", () => {
  test("returns medium-severity global macro events", async () => {
    mockFetchSequence([{ body: loadFixture("forex-factory-week.rss.xml") }]);
    const events = await fetchForexFactory();
    expect(events).toHaveLength(3);
    expect(events.every((e) => e.source === "forexfactory")).toBe(true);
    expect(events.every((e) => e.severity === "medium")).toBe(true);
    expect(events.every((e) => e.regions.includes("global"))).toBe(true);
    expect(events.every((e) => e.categories.includes("macro"))).toBe(true);
  });
});
