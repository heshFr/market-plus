import { afterEach, describe, expect, test } from "vitest";
import { fetchRss } from "../_rss.js";
import { loadFixture, mockFetchOk, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchRss — RSS 2.0", () => {
  test("parses items with CDATA and entities", async () => {
    mockFetchOk(loadFixture("moneycontrol-results.rss.xml"));
    const items = await fetchRss("https://example/feed");
    expect(items).toHaveLength(2);
    expect(items[0]?.title).toBe("Reliance Industries Q2 net profit rises 12%");
    expect(items[0]?.guid).toContain("moneycontrol.com");
    expect(items[0]?.pubDate.toISOString()).toBe("2026-05-20T05:00:00.000Z");
  });

  test("falls back to link when guid missing — and skips item without link", async () => {
    mockFetchOk(loadFixture("moneycontrol-results.rss.xml"));
    const items = await fetchRss("https://example/feed");
    expect(items.find((it) => it.title.includes("Invalid"))).toBeUndefined();
    expect(items[1]?.guid).toBe("mc-12346");
  });

  test("returns empty array when body is empty", async () => {
    mockFetchOk("");
    const items = await fetchRss("https://example/feed");
    expect(items).toEqual([]);
  });
});

describe("fetchRss — Atom", () => {
  test("parses <entry> blocks with href + summary/content", async () => {
    mockFetchOk(loadFixture("generic-atom.xml"));
    const items = await fetchRss("https://example/atom");
    expect(items).toHaveLength(2);
    expect(items[0]?.link).toBe("https://example.org/atom/1");
    expect(items[0]?.description).toBe("Body content for atom 1");
    expect(items[1]?.pubDate.toISOString()).toBe("2026-05-20T09:00:00.000Z");
  });
});
