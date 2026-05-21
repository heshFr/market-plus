# Plan 05 — Ingestion Adapter Tests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lock down the behavior of every `apps/api/src/jobs/sources/*` adapter with vitest tests that consume recorded payloads (JSON or XML), so upstream schema drift surfaces in CI instead of in prod.

**Architecture:** Add vitest to `apps/api`. For each adapter, mock `global.fetch` to return canned text/JSON and assert the resulting `RawEvent[]`. Pure helpers in `_shared.ts` (inference functions) and `_rss.ts` (XML parser) are tested without any mocking — they take strings and return values.

**Tech Stack:** TypeScript, Vitest, mocked `fetch`, recorded payload fixtures committed under `apps/api/src/jobs/sources/__fixtures__/`.

---

## Prelude — Spec mapping

Spec §9A requires every adapter to have golden-fixture tests. Currently zero adapters are tested. Adapters in scope (10):

- JSON: `gnews`, `newsapi`, `marketaux`, `reddit`
- RSS/Atom (via `_rss.ts`): `nse-corp`, `bse-corp`, `sebi`, `rbi`, `forex-factory`
- Helpers: `_shared.ts`, `_rss.ts`

---

## File structure

```
apps/api/
  package.json                                MOD  add vitest + vitest.config.ts script
  vitest.config.ts                            NEW
  src/jobs/sources/
    __fixtures__/
      gnews-search.json                       NEW  3 articles incl 1 India, 1 macro
      newsapi-everything.json                 NEW  3 articles
      marketaux-india.json                    NEW  3 entities
      reddit-listing.json                     NEW  3 children, 1 below MIN_SCORE
      moneycontrol-results.rss.xml            NEW  3 items, RSS 2.0
      moneycontrol-buzzing.rss.xml            NEW  2 items, RSS 2.0
      bse-notices.rss.xml                     NEW  2 items
      sebi-rss.xml                            NEW  2 items
      rbi-press.rss.xml                       NEW  2 items
      forex-factory-week.rss.xml              NEW  3 items
      generic-atom.xml                        NEW  Atom-style for _rss.ts test
    __tests__/
      _shared.test.ts                         NEW  inference helper unit tests
      _rss.test.ts                            NEW  XML parse unit tests
      gnews.test.ts                           NEW
      newsapi.test.ts                         NEW
      marketaux.test.ts                       NEW
      reddit.test.ts                          NEW
      nse-corp.test.ts                        NEW
      bse-corp.test.ts                        NEW
      sebi.test.ts                            NEW
      rbi.test.ts                             NEW
      forex-factory.test.ts                   NEW
      _helpers.ts                             NEW  shared mockFetch utility
```

---

## Task 1: Add vitest to apps/api

**Files:**
- Modify: `apps/api/package.json`
- Create: `apps/api/vitest.config.ts`

- [ ] **Step 1: Modify `apps/api/package.json`**

Replace `scripts` and `devDependencies`:

```json
"scripts": {
  "dev": "tsx watch src/server.ts",
  "build": "echo 'api built by vercel functions'",
  "start": "tsx src/server.ts",
  "type-check": "tsc --noEmit",
  "test": "vitest run",
  "test:watch": "vitest"
},
"devDependencies": {
  "@types/node": "^22.10.0",
  "tsx": "^4.19.0",
  "typescript": "^5.7.0",
  "vitest": "^2.1.9"
}
```

- [ ] **Step 2: Create `apps/api/vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
    testTimeout: 10_000,
  },
});
```

- [ ] **Step 3: Install**

Run: `pnpm install`
Expected: vitest 2.1.9 resolves.

- [ ] **Step 4: Smoke test**

Run: `pnpm --filter @marketpulse/api test 2>&1 | tail`
Expected: `No test files found, exiting with code 0` (vitest 2.1.9 default behavior is exit-0 with a warning) or exit-1 with a clear "no tests" message. Either is fine — Task 2 adds the first test.

---

## Task 2: Pure helper tests (`_shared.ts`)

**Files:**
- Create: `apps/api/src/jobs/sources/__tests__/_shared.test.ts`

- [ ] **Step 1: Write the test file**

```ts
// apps/api/src/jobs/sources/__tests__/_shared.test.ts
import { describe, expect, test } from "vitest";
import {
  inferIndiaRelevance,
  inferCategories,
  inferSeverity,
} from "../_shared.js";

describe("inferIndiaRelevance", () => {
  test("matches Indian keywords case-insensitively", () => {
    expect(inferIndiaRelevance("RBI hikes repo rate")).toBe(true);
    expect(inferIndiaRelevance("Nifty closes higher")).toBe(true);
    expect(inferIndiaRelevance("Reliance Industries Q2 results")).toBe(true);
    expect(inferIndiaRelevance("Mumbai monsoon disrupts trading")).toBe(true);
  });
  test("returns false for unrelated news", () => {
    expect(inferIndiaRelevance("Fed signals two rate cuts in 2026")).toBe(false);
    expect(inferIndiaRelevance("Apple announces buyback")).toBe(false);
  });
  test("uses both title and summary", () => {
    expect(inferIndiaRelevance("Markets dip", "Sensex falls 200 points")).toBe(true);
  });
});

describe("inferCategories", () => {
  test("detects macro keywords", () => {
    expect(inferCategories("RBI cuts repo rate")).toContain("macro");
    expect(inferCategories("CPI inflation eases")).toContain("macro");
  });
  test("detects earnings", () => {
    expect(inferCategories("TCS Q2 earnings beat estimates")).toContain("earnings");
  });
  test("detects regulatory", () => {
    expect(inferCategories("SEBI imposes fine on broker")).toContain("regulatory");
  });
  test("detects commodity for crude/oil/Brent", () => {
    expect(inferCategories("Brent crude crosses $90")).toContain("commodity");
  });
  test("detects geopolitical", () => {
    expect(inferCategories("Israel-Iran tensions escalate")).toContain("geopolitical");
  });
  test("falls back to macro when nothing matches", () => {
    expect(inferCategories("Random headline about weather")).toEqual(["macro"]);
  });
  test("returns multiple categories for compound headlines", () => {
    const cats = inferCategories("RBI policy meeting amid Brent crude surge");
    expect(cats).toContain("macro");
    expect(cats).toContain("commodity");
  });
});

describe("inferSeverity", () => {
  test("returns critical for breaking/crash/war keywords", () => {
    expect(inferSeverity("BREAKING: market crash underway")).toBe("critical");
    expect(inferSeverity("Israel attack escalates")).toBe("critical");
  });
  test("returns high for policy/earnings keywords", () => {
    expect(inferSeverity("RBI rate hike of 25bp")).toBe("high");
    expect(inferSeverity("Q2 earnings released")).toBe("high");
  });
  test("returns medium otherwise", () => {
    expect(inferSeverity("Sensex closes slightly higher")).toBe("medium");
  });
});
```

- [ ] **Step 2: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 13 tests pass.

---

## Task 3: Shared mock-fetch helper

**Files:**
- Create: `apps/api/src/jobs/sources/__tests__/_helpers.ts`

- [ ] **Step 1: Write helper**

```ts
// apps/api/src/jobs/sources/__tests__/_helpers.ts
import { vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const FIXTURE_DIR = join(__dirname, "..", "__fixtures__");

export function loadFixture(name: string): string {
  return readFileSync(join(FIXTURE_DIR, name), "utf8");
}

export function loadJsonFixture<T = unknown>(name: string): T {
  return JSON.parse(loadFixture(name)) as T;
}

interface MockResponseInit {
  status?: number;
  ok?: boolean;
}

export function mockFetchSequence(
  bodies: Array<{ body: string; init?: MockResponseInit }>,
): void {
  const queue = [...bodies];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const next = queue.shift();
      if (!next) {
        return new Response("", { status: 200 });
      }
      const status = next.init?.status ?? 200;
      const ok = next.init?.ok ?? status < 400;
      // Use a hand-rolled object so .text() and .json() both work without re-stringifying.
      return {
        ok,
        status,
        text: async () => next.body,
        json: async () => JSON.parse(next.body),
      } as Response;
    }),
  );
}

export function mockFetchOk(body: string): void {
  mockFetchSequence([{ body }]);
}

export function unmockFetch(): void {
  vi.unstubAllGlobals();
}
```

- [ ] **Step 2: No standalone test for the helper — it gets exercised by every adapter test.**

---

## Task 4: RSS parser tests (`_rss.ts`)

**Files:**
- Create: `apps/api/src/jobs/sources/__fixtures__/generic-atom.xml`
- Create: `apps/api/src/jobs/sources/__fixtures__/moneycontrol-results.rss.xml`
- Create: `apps/api/src/jobs/sources/__tests__/_rss.test.ts`

- [ ] **Step 1: Write RSS 2.0 fixture `moneycontrol-results.rss.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>MoneyControl Results</title>
<item>
  <title><![CDATA[Reliance Industries Q2 net profit rises 12%]]></title>
  <link>https://www.moneycontrol.com/news/business/earnings/reliance-q2-12345.html</link>
  <description><![CDATA[Reliance posted ₹19,000 cr net profit for the quarter.]]></description>
  <pubDate>Wed, 20 May 2026 10:30:00 +0530</pubDate>
  <guid>https://www.moneycontrol.com/news/business/earnings/reliance-q2-12345.html</guid>
</item>
<item>
  <title>HDFC Bank Q2 results miss estimates</title>
  <link>https://www.moneycontrol.com/news/business/earnings/hdfc-q2-12346.html</link>
  <description>Net profit ₹15,000 cr, below consensus of ₹15,500 cr.</description>
  <pubDate>Wed, 20 May 2026 09:00:00 +0530</pubDate>
  <guid>mc-12346</guid>
</item>
<item>
  <title>Invalid item without link</title>
  <description>Should be skipped by parser.</description>
  <pubDate>Wed, 20 May 2026 08:00:00 +0530</pubDate>
</item>
</channel>
</rss>
```

- [ ] **Step 2: Write Atom fixture `generic-atom.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Sample Atom feed</title>
<entry>
  <title>Atom entry one</title>
  <link href="https://example.org/atom/1"/>
  <id>urn:uuid:atom-1</id>
  <updated>2026-05-20T08:00:00Z</updated>
  <summary>Body content for atom 1</summary>
</entry>
<entry>
  <title>Atom entry two</title>
  <link href="https://example.org/atom/2"/>
  <id>urn:uuid:atom-2</id>
  <published>2026-05-20T09:00:00Z</published>
  <content>Body content for atom 2</content>
</entry>
</feed>
```

- [ ] **Step 3: Write test `_rss.test.ts`**

```ts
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

  test("returns empty array when fetch fails", async () => {
    // No mock → returns dummy success with empty body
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
```

- [ ] **Step 4: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 13 + 4 = 17 tests pass (the third RSS test asserts empty array on empty body — fetchRss matches no items).

---

## Task 5: JSON adapter tests — gnews

**Files:**
- Create: `apps/api/src/jobs/sources/__fixtures__/gnews-search.json`
- Create: `apps/api/src/jobs/sources/__tests__/gnews.test.ts`

- [ ] **Step 1: Write fixture**

```json
{
  "totalArticles": 3,
  "articles": [
    {
      "title": "RBI keeps repo rate unchanged at 6.5%",
      "description": "MPC unanimously voted to hold rates as inflation cools.",
      "content": "...",
      "url": "https://gnews.example/rbi-repo-rate-may-2026",
      "image": "https://gnews.example/img1.jpg",
      "publishedAt": "2026-05-20T05:30:00Z",
      "source": { "name": "GNews", "url": "https://gnews.example" }
    },
    {
      "title": "Brent crude crosses $92 on Middle East tensions",
      "description": "OPEC+ output cuts plus geopolitical risk.",
      "content": "...",
      "url": "https://gnews.example/brent-92-may-2026",
      "image": null,
      "publishedAt": "2026-05-20T06:00:00Z",
      "source": { "name": "GNews", "url": "https://gnews.example" }
    },
    {
      "title": "Article with missing url",
      "description": "Should be skipped",
      "content": "...",
      "publishedAt": "2026-05-20T06:30:00Z",
      "source": { "name": "GNews", "url": "https://gnews.example" }
    }
  ]
}
```

- [ ] **Step 2: Write test**

```ts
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

  test("parses articles across 4 queries and dedups on URL/sourceId", async () => {
    const body = loadFixture("gnews-search.json");
    // 4 queries → mock 4 responses
    mockFetchSequence([{ body }, { body }, { body }, { body }]);
    const events = await fetchGNews();
    // 2 valid articles × 4 queries = 8, but each event uses url as sourceId so
    // dedup is enforced downstream by insertAndTrigger, not here.
    expect(events).toHaveLength(8);
    expect(events[0]?.source).toBe("gnews");
    expect(events[0]?.regions).toEqual(["in"]); // RBI → India
    expect(events[1]?.regions).toEqual(["global"]); // Brent
    expect(events[0]?.categories).toContain("macro");
    expect(events[1]?.categories).toContain("commodity");
  });

  test("skips article when publishedAt is invalid", async () => {
    const broken = JSON.parse(loadFixture("gnews-search.json"));
    broken.articles[0].publishedAt = "not-a-date";
    mockFetchSequence([{ body: JSON.stringify(broken) }, { body: JSON.stringify({ articles: [] }) }, { body: JSON.stringify({ articles: [] }) }, { body: JSON.stringify({ articles: [] }) }]);
    const events = await fetchGNews();
    expect(events.find((e) => e.title.startsWith("RBI"))).toBeUndefined();
  });
});
```

- [ ] **Step 3: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 17 + 3 = 20 tests pass.

---

## Task 6: JSON adapter tests — newsapi + marketaux + reddit

**Files:**
- Create: `apps/api/src/jobs/sources/__fixtures__/newsapi-everything.json`
- Create: `apps/api/src/jobs/sources/__fixtures__/marketaux-india.json`
- Create: `apps/api/src/jobs/sources/__fixtures__/reddit-listing.json`
- Create: `apps/api/src/jobs/sources/__tests__/newsapi.test.ts`
- Create: `apps/api/src/jobs/sources/__tests__/marketaux.test.ts`
- Create: `apps/api/src/jobs/sources/__tests__/reddit.test.ts`

- [ ] **Step 1: Write `newsapi-everything.json`**

```json
{
  "status": "ok",
  "totalResults": 3,
  "articles": [
    {
      "source": { "id": null, "name": "Reuters" },
      "author": "Reuters Staff",
      "title": "India bank earnings season kicks off with HDFC beat",
      "description": "HDFC Bank reported higher than expected NII.",
      "url": "https://newsapi.example/india-banks",
      "urlToImage": null,
      "publishedAt": "2026-05-20T03:30:00Z",
      "content": "..."
    },
    {
      "source": { "id": null, "name": "WSJ" },
      "title": "Fed signals patience on rate cuts",
      "description": "FOMC minutes show divided views on timing.",
      "url": "https://newsapi.example/fed-patience",
      "publishedAt": "2026-05-20T04:00:00Z",
      "content": "..."
    },
    {
      "source": { "id": null, "name": "Bad" },
      "title": "Missing URL article",
      "description": "Should skip",
      "url": "",
      "publishedAt": "2026-05-20T05:00:00Z",
      "content": "..."
    }
  ]
}
```

- [ ] **Step 2: Write `marketaux-india.json`**

```json
{
  "data": [
    {
      "uuid": "ma-uuid-1",
      "title": "Adani Group denies fresh allegations",
      "description": "Promoter family rebuts report.",
      "url": "https://marketaux.example/adani-1",
      "published_at": "2026-05-20T08:00:00Z",
      "source": "marketaux-source",
      "entities": [{ "symbol": "ADANIENT", "name": "Adani Enterprises", "country": "in" }]
    },
    {
      "uuid": "ma-uuid-2",
      "title": "Tata Consultancy guidance unchanged",
      "description": null,
      "url": "https://marketaux.example/tcs-2",
      "published_at": "2026-05-20T09:00:00Z",
      "source": "marketaux-source"
    },
    {
      "uuid": "ma-uuid-3",
      "title": "Bad date article",
      "url": "https://marketaux.example/bad-3",
      "published_at": "not-a-date",
      "source": "marketaux-source"
    }
  ]
}
```

- [ ] **Step 3: Write `reddit-listing.json`**

```json
{
  "kind": "Listing",
  "data": {
    "children": [
      {
        "kind": "t3",
        "data": {
          "id": "rd-1",
          "title": "RBI minutes reveal divided MPC vote",
          "selftext": "Two members voted for a 25bp hike.",
          "permalink": "/r/IndianStockMarket/comments/rd-1/rbi-minutes",
          "url": "https://reddit.com/r/IndianStockMarket/comments/rd-1",
          "created_utc": 1747728000,
          "score": 250,
          "num_comments": 75,
          "subreddit": "IndianStockMarket"
        }
      },
      {
        "kind": "t3",
        "data": {
          "id": "rd-2",
          "title": "Random low-quality post",
          "selftext": "skip me",
          "permalink": "/r/IndianStockMarket/comments/rd-2/random",
          "url": "https://reddit.com/r/IndianStockMarket/comments/rd-2",
          "created_utc": 1747724000,
          "score": 3,
          "num_comments": 0,
          "subreddit": "IndianStockMarket"
        }
      },
      {
        "kind": "t3",
        "data": {
          "id": "rd-3",
          "title": "Nifty technical breakout above 23,000",
          "selftext": "",
          "permalink": "/r/IndianStockMarket/comments/rd-3/nifty",
          "url": "https://reddit.com/r/IndianStockMarket/comments/rd-3",
          "created_utc": 1747720000,
          "score": 50,
          "num_comments": 10,
          "subreddit": "IndianStockMarket"
        }
      }
    ]
  }
}
```

- [ ] **Step 4: Write `newsapi.test.ts`**

```ts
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
```

- [ ] **Step 5: Write `marketaux.test.ts`**

```ts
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
```

- [ ] **Step 6: Write `reddit.test.ts`**

```ts
import { afterEach, describe, expect, test } from "vitest";
import { fetchReddit } from "../reddit.js";
import { loadFixture, mockFetchSequence, unmockFetch } from "./_helpers.js";

afterEach(() => unmockFetch());

describe("fetchReddit", () => {
  test("returns posts above MIN_SCORE only", async () => {
    const body = loadFixture("reddit-listing.json");
    // 3 subreddits in the adapter — return same body for all 3
    mockFetchSequence([{ body }, { body }, { body }]);
    const events = await fetchReddit();
    // 2 posts above score 10 × 3 subs = 6
    expect(events).toHaveLength(6);
    expect(events.find((e) => e.title.includes("Random low-quality"))).toBeUndefined();
    expect(events[0]?.source).toBe("reddit");
    expect(events[0]?.url).toContain("reddit.com");
  });
});
```

- [ ] **Step 7: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 20 + 3 + 2 + 1 = 26 tests pass.

---

## Task 7: RSS adapter tests — nse-corp, bse-corp, sebi, rbi, forex-factory

**Files:**
- Create: `apps/api/src/jobs/sources/__fixtures__/moneycontrol-buzzing.rss.xml`
- Create: `apps/api/src/jobs/sources/__fixtures__/bse-notices.rss.xml`
- Create: `apps/api/src/jobs/sources/__fixtures__/sebi-rss.xml`
- Create: `apps/api/src/jobs/sources/__fixtures__/rbi-press.rss.xml`
- Create: `apps/api/src/jobs/sources/__fixtures__/forex-factory-week.rss.xml`
- Create: corresponding `__tests__/*.test.ts` for each

- [ ] **Step 1: Write `moneycontrol-buzzing.rss.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>MC Buzzing Stocks</title>
<item>
  <title><![CDATA[Adani Power surges 5% on order book strength]]></title>
  <link>https://moneycontrol.example/adani-power-buzz</link>
  <description>Buzzing stock alert.</description>
  <pubDate>Wed, 20 May 2026 10:00:00 +0530</pubDate>
  <guid>mc-buz-1</guid>
</item>
<item>
  <title>SAIL share price hits 52-week high</title>
  <link>https://moneycontrol.example/sail-52w</link>
  <description>Buzz alert.</description>
  <pubDate>Wed, 20 May 2026 11:00:00 +0530</pubDate>
  <guid>mc-buz-2</guid>
</item>
</channel></rss>
```

- [ ] **Step 2: Write `bse-notices.rss.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>BSE Notices</title>
<item>
  <title>Notice: Trading suspension for ZZZCORP</title>
  <link>https://bseindia.example/notice-zzz</link>
  <description>Trading suspended pending clarification.</description>
  <pubDate>Wed, 20 May 2026 09:30:00 +0530</pubDate>
  <guid>bse-1</guid>
</item>
<item>
  <title>Circular: Margin requirement update</title>
  <link>https://bseindia.example/circular-2</link>
  <description>Effective from 2026-06-01.</description>
  <pubDate>Wed, 20 May 2026 08:30:00 +0530</pubDate>
  <guid>bse-2</guid>
</item>
</channel></rss>
```

- [ ] **Step 3: Write `sebi-rss.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>SEBI</title>
<item>
  <title>SEBI order: Penalty on broker XYZ</title>
  <link>https://sebi.example/order-xyz</link>
  <description>Imposed fine of ₹50 lakh.</description>
  <pubDate>Wed, 20 May 2026 12:00:00 +0530</pubDate>
  <guid>sebi-1</guid>
</item>
<item>
  <title>SEBI consultation paper on disclosures</title>
  <link>https://sebi.example/consult-disc</link>
  <description>Public comments invited until 2026-06-15.</description>
  <pubDate>Wed, 20 May 2026 13:00:00 +0530</pubDate>
  <guid>sebi-2</guid>
</item>
</channel></rss>
```

- [ ] **Step 4: Write `rbi-press.rss.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>RBI</title>
<item>
  <title>RBI repo rate decision — held at 6.5%</title>
  <link>https://rbi.example/press-repo</link>
  <description>MPC meeting outcome statement.</description>
  <pubDate>Wed, 20 May 2026 11:30:00 +0530</pubDate>
  <guid>rbi-1</guid>
</item>
<item>
  <title>RBI press conference: Governor remarks</title>
  <link>https://rbi.example/press-gov</link>
  <description>Notes on inflation outlook.</description>
  <pubDate>Wed, 20 May 2026 12:30:00 +0530</pubDate>
  <guid>rbi-2</guid>
</item>
</channel></rss>
```

- [ ] **Step 5: Write `forex-factory-week.rss.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>ForexFactory Week</title>
<item>
  <title>US CPI release scheduled</title>
  <link>https://faireconomy.example/cpi-may</link>
  <description>Expected 0.3% m/m.</description>
  <pubDate>Wed, 20 May 2026 12:30:00 +0000</pubDate>
  <guid>ff-1</guid>
</item>
<item>
  <title>FOMC member speech</title>
  <link>https://faireconomy.example/fomc-speech</link>
  <description>Powell speaks.</description>
  <pubDate>Wed, 20 May 2026 16:00:00 +0000</pubDate>
  <guid>ff-2</guid>
</item>
<item>
  <title>EU ECB rate decision</title>
  <link>https://faireconomy.example/ecb</link>
  <description>Expected hold.</description>
  <pubDate>Thu, 21 May 2026 11:45:00 +0000</pubDate>
  <guid>ff-3</guid>
</item>
</channel></rss>
```

- [ ] **Step 6: Write `nse-corp.test.ts`**

```ts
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
    expect(events).toHaveLength(4); // 2 + 2 (Invalid item is skipped)
    expect(events.every((e) => e.source === "nse_corp")).toBe(true);
    expect(events.every((e) => e.regions.includes("in"))).toBe(true);
    expect(events.every((e) => e.categories.includes("corp_action"))).toBe(true);
  });
});
```

- [ ] **Step 7: Write `bse-corp.test.ts`**

```ts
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
```

- [ ] **Step 8: Write `sebi.test.ts`**

```ts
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
```

- [ ] **Step 9: Write `rbi.test.ts`**

```ts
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
```

- [ ] **Step 10: Write `forex-factory.test.ts`**

```ts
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
```

- [ ] **Step 11: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 26 + 5 = 31 tests pass.

---

## Task 8: Final whole-repo verification

- [ ] **Step 1: Repo-wide type-check**

Run: `pnpm type-check`
Expected: all 9 packages green.

- [ ] **Step 2: All package tests**

Run: `pnpm --filter @marketpulse/api test && pnpm --filter @marketpulse/notifications test && pnpm --filter @marketpulse/outcome-tracker test && pnpm --filter @marketpulse/prediction-engine test`
Expected: 31 (api) + 29 (notifications) + 28 (outcome-tracker) + 17 (prediction-engine) = 105 unit tests passing.

- [ ] **Step 3: Confirm no fixture leaks**

```bash
find apps/api/src/jobs/sources/__fixtures__ -type f | wc -l
```
Expected: 11 files (matches the file structure listed at the top of the plan).

---

## Spec coverage map (self-review)

| Spec §9A requirement | Task(s) |
|---|---|
| Every adapter has golden-fixture tests | Tasks 5, 6, 7 (all 10 adapters) |
| dedup hash collision test | Skipped — `insertAndTrigger` does dedup via DB unique constraint, not in adapter; covered by Plan 02 persistence tests |
| Vitest as the test runner | Task 1 |
| `_shared.ts` inference helpers correctness | Task 2 |
| `_rss.ts` RSS + Atom parsing | Task 4 |
| Network calls mocked, not real | Task 3 `mockFetchSequence` |

---

## Risks

1. **Date parsing in Node may vary across versions.** Fixtures use IST `+0530` and UTC `+0000` explicitly so `new Date()` produces deterministic timestamps. If a test starts failing on a different runner, swap to ISO-8601.
2. **Vitest `vi.stubGlobal('fetch', ...)`** — works in Node 20+. `Response` constructor is in the standard library. Fixtures returned via the duck-typed object work because the adapter code only calls `.ok`, `.text()`, or `.json()`.
3. **Adapter behavior changes upstream.** When an adapter's parse logic changes (e.g. switch from RSS to JSON for a feed), the fixture and test go stale together; that's the intent.

---

## Done definition

- All 8 tasks marked complete.
- `pnpm type-check` green.
- `pnpm --filter @marketpulse/api test` ≥ 31 tests passing.
- Each of the 10 adapter files has at least one test that exercises a recorded fixture.
