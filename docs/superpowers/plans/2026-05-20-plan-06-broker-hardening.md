# Plan 06 — Broker Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lock down the broker subsystem per spec §7C + §9A: AES-256-GCM credential encryption round-trip tests, OAuth URL builders for Zerodha/Upstox, and a new deep-link URL module covering all 4 brokers × 3 platforms × multi-symbol matrix.

**Architecture:** Tests live alongside the existing adapters under `apps/api/src/brokers/__tests__/`. New `deep-link.ts` exports a pure `buildBrokerDeepLink(broker, symbol, platform)` function plus a `pickPlatform(userAgent)` helper. A new tRPC procedure `brokers.deepLink({symbol})` returns ready-to-open URLs for the user's preferred broker.

**Tech Stack:** TypeScript, vitest, Node crypto (already used), Hono+tRPC (existing).

---

## Prelude — Spec mapping (§7C + §9A)

| Requirement | Where it lands |
|---|---|
| AES-256-GCM credential encryption round-trip + tamper detection | Task 2 |
| Per-broker deep-link URL patterns (Zerodha, Groww, Upstox, Angel One) | Task 3 |
| Platform detection (Android vs iOS vs desktop) | Task 3 |
| URL-builder matrix test: 4 brokers × 3 platforms × 5 symbols = 60 cases | Task 4 |
| OAuth `buildAuthUrl` for Zerodha + Upstox returns expected param set | Task 5 |
| `validateKeys` rejects too-short inputs (Groww + Angel One) | Task 6 |
| tRPC `brokers.deepLink({symbol})` returns mobile + web URLs | Task 7 |

Out of scope (deferred to a later plan): real OAuth code-exchange tests that need a live broker; `fetchHoldings` against canned responses (lower-leverage; covered by Plan 05 mocking pattern but not required for launch gating).

---

## File structure

```
apps/api/src/brokers/
  deep-link.ts                          NEW  pure URL builders + platform detection
  __tests__/
    crypto.test.ts                      NEW  AES-256-GCM round-trip + tamper detection
    deep-link.test.ts                   NEW  matrix test
    adapters.test.ts                    NEW  auth-URL + validateKeys tests
  index.ts                              MOD  re-export new deep-link helpers

apps/api/src/trpc/routers/
  brokers.ts                            MOD  add `deepLink({symbol})` procedure
```

---

## Task 1: Crypto round-trip tests

**Files:**
- Create: `apps/api/src/brokers/__tests__/crypto.test.ts`

- [ ] **Step 1: Write tests**

```ts
// apps/api/src/brokers/__tests__/crypto.test.ts
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { encryptCredentials, decryptCredentials } from "../crypto.js";
import { randomBytes } from "node:crypto";

const ORIG = process.env.BROKER_ENCRYPTION_KEY;

beforeEach(() => {
  process.env.BROKER_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});
afterEach(() => {
  process.env.BROKER_ENCRYPTION_KEY = ORIG;
});

describe("encryptCredentials / decryptCredentials", () => {
  test("round-trips a credentials object", () => {
    const payload = { kind: "groww", apiKey: "k-1234", apiSecret: "s-5678" };
    const blob = encryptCredentials(payload);
    expect(Buffer.isBuffer(blob)).toBe(true);
    expect(blob.length).toBeGreaterThan(payload.kind.length); // iv+tag+ciphertext
    const decoded = decryptCredentials<typeof payload>(blob);
    expect(decoded).toEqual(payload);
  });

  test("produces different ciphertext for the same plaintext (random IV)", () => {
    const payload = { kind: "zerodha", apiKey: "k", apiSecret: "s", accessToken: "t", loginAt: "now" };
    const a = encryptCredentials(payload);
    const b = encryptCredentials(payload);
    expect(a.equals(b)).toBe(false);
  });

  test("rejects tampered ciphertext (GCM auth tag mismatch)", () => {
    const blob = encryptCredentials({ kind: "upstox", accessToken: "t" });
    blob[blob.length - 1] ^= 0x01;
    expect(() => decryptCredentials(blob)).toThrow();
  });

  test("rejects tampered IV", () => {
    const blob = encryptCredentials({ kind: "upstox", accessToken: "t" });
    blob[0] ^= 0x01;
    expect(() => decryptCredentials(blob)).toThrow();
  });

  test("throws when key env is missing", () => {
    delete process.env.BROKER_ENCRYPTION_KEY;
    expect(() => encryptCredentials({})).toThrow(/BROKER_ENCRYPTION_KEY missing/);
  });

  test("throws when key env is wrong length", () => {
    process.env.BROKER_ENCRYPTION_KEY = randomBytes(16).toString("base64");
    expect(() => encryptCredentials({})).toThrow(/32 bytes/);
  });
});
```

- [ ] **Step 2: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: previous 30 + 6 = 36 tests pass.

---

## Task 2: Implement deep-link.ts

**Files:**
- Create: `apps/api/src/brokers/deep-link.ts`

- [ ] **Step 1: Write the module**

```ts
// apps/api/src/brokers/deep-link.ts
import type { BrokerId } from "./types.js";

export type Platform = "android" | "ios" | "desktop";

const RE_ANDROID = /Android/i;
const RE_IOS = /(iPhone|iPad|iPod)/i;

export function pickPlatform(userAgent: string | null | undefined): Platform {
  if (!userAgent) return "desktop";
  if (RE_IOS.test(userAgent)) return "ios";
  if (RE_ANDROID.test(userAgent)) return "android";
  return "desktop";
}

function slugify(symbol: string): string {
  return symbol.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export interface DeepLinkUrls {
  /** Native scheme — opens broker mobile app. */
  scheme: string | null;
  /** Web/desktop fallback. Always defined. */
  web: string;
}

/**
 * Builds deep-link URLs for a (broker, symbol) pair. `exchange` defaults to NSE
 * because the India universe is NSE-listed; pass "BSE" only for BSE-only names.
 */
export function buildBrokerDeepLink(args: {
  broker: BrokerId;
  symbol: string;
  exchange?: "NSE" | "BSE";
}): DeepLinkUrls {
  const symbol = args.symbol.toUpperCase();
  const exchange = args.exchange ?? "NSE";
  switch (args.broker) {
    case "zerodha":
      return {
        scheme: `kite://stocks/${exchange}/${symbol}`,
        web: `https://kite.zerodha.com/chart/web/ciq/${exchange}/${symbol}`,
      };
    case "groww":
      return {
        scheme: `groww://stocks/${symbol}`,
        web: `https://groww.in/stocks/${slugify(symbol)}`,
      };
    case "upstox":
      return {
        scheme: `upstox://stock?symbol=${encodeURIComponent(symbol)}&exchange=${exchange}`,
        web: `https://pro.upstox.com/equity/${exchange}/${symbol}`,
      };
    case "angelone":
      return {
        scheme: `smartapi://stock?symbol=${encodeURIComponent(symbol)}`,
        web: `https://www.angelone.in/stocks/${slugify(symbol)}`,
      };
  }
}

/** Picks the appropriate URL for the given platform. Mobile platforms prefer scheme. */
export function urlForPlatform(urls: DeepLinkUrls, platform: Platform): string {
  if ((platform === "android" || platform === "ios") && urls.scheme) return urls.scheme;
  return urls.web;
}
```

- [ ] **Step 2: Re-export from brokers index**

In `apps/api/src/brokers/index.ts`, add at the bottom:

```ts
export { buildBrokerDeepLink, urlForPlatform, pickPlatform } from "./deep-link.js";
export type { Platform, DeepLinkUrls } from "./deep-link.js";
```

- [ ] **Step 3: Type-check**

Run: `pnpm --filter @marketpulse/api type-check`
Expected: passes.

---

## Task 3: Deep-link URL matrix test

**Files:**
- Create: `apps/api/src/brokers/__tests__/deep-link.test.ts`

- [ ] **Step 1: Write tests**

```ts
import { describe, expect, test } from "vitest";
import {
  buildBrokerDeepLink,
  pickPlatform,
  urlForPlatform,
} from "../deep-link.js";
import type { BrokerId } from "../types.js";

const BROKERS: BrokerId[] = ["groww", "zerodha", "upstox", "angelone"];
const SYMBOLS = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ITC"];

describe("pickPlatform", () => {
  test("detects iOS", () => {
    expect(
      pickPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15"),
    ).toBe("ios");
    expect(pickPlatform("Mozilla/5.0 (iPad; CPU OS 16_4 like Mac OS X)")).toBe("ios");
  });
  test("detects Android", () => {
    expect(pickPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("android");
  });
  test("falls back to desktop", () => {
    expect(pickPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
    expect(pickPlatform(null)).toBe("desktop");
    expect(pickPlatform(undefined)).toBe("desktop");
  });
});

describe("buildBrokerDeepLink — matrix", () => {
  for (const broker of BROKERS) {
    for (const symbol of SYMBOLS) {
      test(`${broker} × ${symbol} produces web + scheme`, () => {
        const urls = buildBrokerDeepLink({ broker, symbol });
        expect(urls.scheme).toBeTruthy();
        expect(urls.web).toMatch(/^https?:\/\//);
        // scheme should contain the symbol in upper case (or url-encoded form)
        expect(urls.scheme).toContain(symbol);
      });
    }
  }

  test("zerodha uses NSE exchange in path", () => {
    const urls = buildBrokerDeepLink({ broker: "zerodha", symbol: "RELIANCE" });
    expect(urls.scheme).toBe("kite://stocks/NSE/RELIANCE");
    expect(urls.web).toBe("https://kite.zerodha.com/chart/web/ciq/NSE/RELIANCE");
  });

  test("groww web URL is slugified lowercase", () => {
    const urls = buildBrokerDeepLink({ broker: "groww", symbol: "HDFCBANK" });
    expect(urls.web).toBe("https://groww.in/stocks/hdfcbank");
  });

  test("upstox URL-encodes symbol in query string", () => {
    const urls = buildBrokerDeepLink({ broker: "upstox", symbol: "M&M" });
    expect(urls.scheme).toContain("symbol=M%26M");
  });

  test("angelone uses smartapi scheme", () => {
    const urls = buildBrokerDeepLink({ broker: "angelone", symbol: "ITC" });
    expect(urls.scheme).toMatch(/^smartapi:\/\//);
  });
});

describe("urlForPlatform", () => {
  test("returns scheme on mobile, web on desktop", () => {
    const urls = buildBrokerDeepLink({ broker: "zerodha", symbol: "TCS" });
    expect(urlForPlatform(urls, "android")).toBe(urls.scheme);
    expect(urlForPlatform(urls, "ios")).toBe(urls.scheme);
    expect(urlForPlatform(urls, "desktop")).toBe(urls.web);
  });

  test("falls back to web when scheme is null", () => {
    expect(urlForPlatform({ scheme: null, web: "https://example/x" }, "android")).toBe(
      "https://example/x",
    );
  });
});
```

- [ ] **Step 2: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 36 + (3 pickPlatform) + (20 matrix individual + 4 sanity) + (2 platform) = 65 tests pass.

---

## Task 4: Adapter buildAuthUrl + validateKeys tests

**Files:**
- Create: `apps/api/src/brokers/__tests__/adapters.test.ts`

- [ ] **Step 1: Write tests**

```ts
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { zerodhaAdapter } from "../adapters/zerodha.js";
import { upstoxAdapter } from "../adapters/upstox.js";
import { growwAdapter } from "../adapters/groww.js";
import { angeloneAdapter } from "../adapters/angelone.js";

const SAVED = { ...process.env };

beforeEach(() => {
  process.env.ZERODHA_API_KEY = "ZK_TEST";
  process.env.ZERODHA_API_SECRET = "ZS_TEST";
  process.env.UPSTOX_API_KEY = "UK_TEST";
  process.env.UPSTOX_API_SECRET = "US_TEST";
  process.env.ANGELONE_API_KEY = "AK_TEST";
  process.env.NODE_ENV = "test"; // make groww validateKeys skip live HTTP
});
afterEach(() => {
  process.env = { ...SAVED };
});

describe("zerodhaAdapter.buildAuthUrl", () => {
  test("encodes state and includes api_key + v=3", () => {
    const url = zerodhaAdapter.buildAuthUrl!("st!ate-1", "https://example/callback");
    expect(url).toContain("api_key=ZK_TEST");
    expect(url).toContain("v=3");
    expect(url).toContain("state=st%21ate-1");
    expect(url.startsWith("https://kite.zerodha.com/connect/login")).toBe(true);
  });

  test("throws when api key env missing", () => {
    delete process.env.ZERODHA_API_KEY;
    expect(() => zerodhaAdapter.buildAuthUrl!("s", "uri")).toThrow();
  });
});

describe("upstoxAdapter.buildAuthUrl", () => {
  test("includes client_id + redirect_uri + state + response_type=code", () => {
    const url = upstoxAdapter.buildAuthUrl!("xyz", "https://example/callback?broker=upstox");
    expect(url).toContain("client_id=UK_TEST");
    expect(url).toContain("response_type=code");
    expect(url).toContain("state=xyz");
    expect(url).toContain("redirect_uri=https%3A%2F%2Fexample%2Fcallback%3Fbroker%3Dupstox");
  });
});

describe("growwAdapter.validateKeys", () => {
  test("rejects short api key", async () => {
    await expect(
      growwAdapter.validateKeys!({ apiKey: "abc", apiSecret: "longer-than-eight" }),
    ).rejects.toThrow(/API key/);
  });

  test("rejects short api secret", async () => {
    await expect(
      growwAdapter.validateKeys!({ apiKey: "longer-than-eight", apiSecret: "ab" }),
    ).rejects.toThrow(/API secret/);
  });

  test("returns groww credentials when shape is valid (live call skipped in test env)", async () => {
    // The adapter swallows live HTTP failures outside production.
    const creds = await growwAdapter.validateKeys!({
      apiKey: "valid-key-1234",
      apiSecret: "valid-secret-5678",
    });
    expect(creds.kind).toBe("groww");
    expect(creds).toMatchObject({ apiKey: "valid-key-1234", apiSecret: "valid-secret-5678" });
  });
});

describe("angeloneAdapter.validateKeys", () => {
  test("requires PIN and TOTP separated by |", async () => {
    await expect(
      angeloneAdapter.validateKeys!({ apiKey: "CLIENT_CODE", apiSecret: "no-pipe" }),
    ).rejects.toThrow(/PIN and TOTP/);
  });
});
```

- [ ] **Step 2: Run**

Run: `pnpm --filter @marketpulse/api test`
Expected: 65 + 6 = 71 tests pass.

---

## Task 5: Wire `brokers.deepLink` tRPC procedure

**Files:**
- Modify: `apps/api/src/trpc/routers/brokers.ts`

- [ ] **Step 1: Add the procedure**

Inside the `brokersRouter` object in `apps/api/src/trpc/routers/brokers.ts`, add:

```ts
  /**
   * Returns ready-to-open URLs for the user's preferred broker (or the user-supplied
   * broker override). The web client picks scheme vs web URL based on UA.
   */
  deepLink: protectedProcedure
    .input(
      z.object({
        symbol: z.string().min(1).max(40),
        broker: z.enum(BROKER_IDS).optional(),
        exchange: z.enum(["NSE", "BSE"]).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      let broker: BrokerId | null = input.broker ?? null;
      if (!broker) {
        const [profile] = await db
          .select({ preferred: schema.users.preferredBroker })
          .from(schema.users)
          .where(eq(schema.users.id, ctx.user.id))
          .limit(1);
        broker = (profile?.preferred as BrokerId | null) ?? null;
      }
      if (!broker) return { broker: null, urls: null } as const;
      const { buildBrokerDeepLink } = await import("../../brokers/deep-link.js");
      const urls = buildBrokerDeepLink({ broker, symbol: input.symbol, exchange: input.exchange });
      return { broker, urls } as const;
    }),
```

(`BROKER_IDS` is already declared at the top of the file. `db`, `schema`, and `eq` are already imported.)

- [ ] **Step 2: Type-check**

Run: `pnpm --filter @marketpulse/api type-check`
Expected: passes.

---

## Task 6: Final verification

- [ ] **Step 1: Whole-repo type-check**

Run: `pnpm type-check`
Expected: 9 packages green.

- [ ] **Step 2: Full test suite (cumulative since Plan 04)**

```
pnpm --filter @marketpulse/api test
pnpm --filter @marketpulse/notifications test
pnpm --filter @marketpulse/outcome-tracker test
pnpm --filter @marketpulse/prediction-engine test
```

Expected:
- api ≥ 71 tests pass
- notifications 29 tests pass
- outcome-tracker 28 tests pass (+ 1 skipped)
- prediction-engine 17 tests pass (+ 8 skipped)
- Total ≥ 145 unit tests passing.

---

## Spec coverage map (self-review)

| Spec §7C / §9A requirement | Task |
|---|---|
| Per-broker deep-link patterns (Zerodha, Groww, Upstox, Angel One) | Task 2 |
| Mobile-scheme vs web fallback | Tasks 2, 3 |
| AES-256-GCM credential encryption round-trip | Task 1 |
| Tamper detection (auth tag, IV) | Task 1 |
| `validateKeys` rejects bad input | Task 4 |
| `buildAuthUrl` includes required params | Task 4 |
| Platform detection from UA | Tasks 2, 3 |
| tRPC procedure for client consumption | Task 5 |

Deferred:
- Real `fetchHoldings` mocked tests — covered by Plan 05 mocking pattern; can be added by extending Task 4 if it becomes a launch blocker.
- Universal-link "fall back if app not installed" timing — pure client UX, no server-side test value.
- Analytics event fire (`broker_handoff_clicked`) — wired in the web component when the deep-link button gets rendered (future plan).

---

## Done definition

- All 6 tasks marked complete.
- `pnpm type-check` green.
- `pnpm --filter @marketpulse/api test` ≥ 71 tests pass.
- `apps/api/src/brokers/deep-link.ts` exists and is re-exported from the brokers index.
- `brokersRouter.deepLink` procedure available to web.
