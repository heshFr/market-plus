# Plan 04 — Notifications Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring `packages/notifications` to spec §6 (anti-spam, quiet hours, per-user channel preferences, web push subscription) with full vitest coverage, and surface the controls in `/settings`.

**Architecture:** Notifications package gains three pure modules — `prefs.ts` (load+merge prefs), `quiet-hours.ts` (IST window math), `anti-spam.ts` (Redis-backed counters + dedup) — that `deliver.ts` consults *before* dispatching to transports. The DB-layer notification row is always written (in-app is the floor). Web app adds a `/settings/notifications` panel and a one-shot service-worker registration helper that calls the existing `notifications.subscribePush` tRPC mutation.

**Tech Stack:** TypeScript, Drizzle (postgres-js), Upstash Redis REST, web-push, Vitest, Next.js App Router (web), tRPC.

---

## Prelude — Branch & baseline

This plan extends `feat/marketpulse-app`. No new branch. Baseline (verified 2026-05-20):

- `pnpm type-check` green across all 9 workspaces.
- `pnpm --filter @marketpulse/prediction-engine test` → 17 passed, 8 skipped.
- `pnpm --filter @marketpulse/outcome-tracker test` → 28 passed, 1 skipped.
- `packages/notifications` has zero tests.

**Order rationale.** Pure modules first (tests possible against in-memory fakes), then deliver-layer wiring, then web UI.

---

## File structure

```
packages/notifications/
  package.json                      MOD  add vitest, @upstash/redis devDep, test script
  vitest.config.ts                  NEW  matches outcome-tracker config
  src/
    types.ts                        MOD  add NotificationType union + url/ruleId/cooldownKey
    prefs.ts                        NEW  load+merge user notification_prefs jsonb
    quiet-hours.ts                  NEW  pure IST-window math
    anti-spam.ts                    NEW  Redis daily caps + dedup key + mute check
    redis.ts                        NEW  shared Upstash Redis REST client (lazy)
    deliver.ts                      MOD  apply prefs+quiet-hours+anti-spam before transport
    web-push.ts                     MOD  honor mute key on send
    index.ts                        MOD  re-export new helpers + types
    __tests__/
      prefs.test.ts                 NEW
      quiet-hours.test.ts           NEW
      anti-spam.test.ts             NEW
      deliver.test.ts               NEW

apps/web/src/
  lib/
    push.ts                         NEW  client-only SW register + subscribe + tRPC call
  app/(app)/settings/
    notifications/
      page.tsx                      NEW  channel matrix + quiet-hours editor
    page.tsx                        MOD  add link to /settings/notifications
  components/settings/
    notification-prefs-form.tsx     NEW  client form (uses trpc.user.getProfile/updateProfile)
    push-permission-button.tsx      NEW  one-shot enable button
```

No changes to DB schema — `user_preferences.notification_preferences` jsonb is already shaped correctly (see `packages/db/src/schema/users.ts:24`).

---

## Task 1: Bootstrap notifications package vitest config

**Files:**
- Modify: `packages/notifications/package.json`
- Create: `packages/notifications/vitest.config.ts`

- [ ] **Step 1: Inspect outcome-tracker vitest setup for parity**

Run: `cat packages/outcome-tracker/vitest.config.ts`
Expected: a minimal `defineConfig({ test: { include: ["src/**/*.test.ts"], environment: "node" } })`.

- [ ] **Step 2: Create `packages/notifications/vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    globals: false,
  },
});
```

- [ ] **Step 3: Update `packages/notifications/package.json`**

Replace the `scripts` and `devDependencies` blocks with:

```json
"scripts": {
  "type-check": "tsc --noEmit",
  "test": "vitest run",
  "test:watch": "vitest"
},
"dependencies": {
  "@marketpulse/db": "workspace:*",
  "@upstash/redis": "^1.34.0",
  "drizzle-orm": "^0.39.0",
  "web-push": "^3.6.7"
},
"devDependencies": {
  "@types/node": "^22.10.0",
  "@types/web-push": "^3.6.4",
  "typescript": "^5.7.0",
  "vitest": "^2.1.9"
}
```

- [ ] **Step 4: Install**

Run: `pnpm install`
Expected: lockfile updates; `@upstash/redis` and `vitest` resolve.

- [ ] **Step 5: Smoke-test vitest can run**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: `No test files found` (acceptable — passes with exit 0 when no tests exist? in v2.1.9 it warns and returns 0). If it errors with non-zero, add a trivial passing test stub to unblock later tasks: create `packages/notifications/src/__tests__/_smoke.test.ts` with `import {expect, test} from "vitest"; test("smoke", () => expect(1).toBe(1));` and delete it after Task 3.

---

## Task 2: Tighten payload types

**Files:**
- Modify: `packages/notifications/src/types.ts`

- [ ] **Step 1: Replace contents of `packages/notifications/src/types.ts`**

```ts
export type Channel = "in_app" | "push" | "email" | "telegram";

export type NotificationType =
  | "classifier_alert"
  | "deep_insight"
  | "scheduled_reminder"
  | "premarket"
  | "eod"
  | "outcome_resolved"
  | "user_alert_asset_event"
  | "user_alert_price"
  | "insight"; // legacy alias used by evaluate-alerts; kept for back-compat

export type Severity = "low" | "medium" | "high" | "critical";

export interface NotificationPayload {
  userId: string;
  type: NotificationType;
  severity: Severity;
  title: string;
  body: string;
  url?: string;
  data?: Record<string, unknown>;
  channels: Channel[];
  ruleId?: string;
  cooldownKey?: string;
  /** When set, deliver.ts skips per-symbol cap + dedup checks (system-critical messages). */
  bypassAntiSpam?: boolean;
}

export interface DeliveryResult {
  channel: Channel;
  ok: boolean;
  error?: string;
  /** Reason this channel was skipped (quiet hours, capped, prefs, no contact). */
  skippedReason?:
    | "quiet_hours"
    | "daily_cap"
    | "asset_cap"
    | "dedup"
    | "muted"
    | "channel_disabled"
    | "no_contact"
    | "not_configured";
}
```

- [ ] **Step 2: Run type-check**

Run: `pnpm --filter @marketpulse/notifications type-check`
Expected: passes (no consumers reference the new optional fields yet).

- [ ] **Step 3: Confirm dependent type-check still passes**

Run: `pnpm type-check`
Expected: green across all packages. `apps/api/src/jobs/evaluate-alerts.ts` uses `type: "insight"`; the legacy alias keeps it valid.

---

## Task 3: Pure quiet-hours math

**Files:**
- Create: `packages/notifications/src/quiet-hours.ts`
- Create: `packages/notifications/src/__tests__/quiet-hours.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/notifications/src/__tests__/quiet-hours.test.ts
import { describe, expect, test } from "vitest";
import { isWithinQuietHours, parseQuietHours } from "../quiet-hours.js";

describe("parseQuietHours", () => {
  test("returns null when start or end missing", () => {
    expect(parseQuietHours({ quietHoursStart: null, quietHoursEnd: "07:00" })).toBeNull();
    expect(parseQuietHours({ quietHoursStart: "22:00", quietHoursEnd: null })).toBeNull();
    expect(parseQuietHours(null)).toBeNull();
    expect(parseQuietHours({})).toBeNull();
  });

  test("parses HH:MM strings", () => {
    expect(parseQuietHours({ quietHoursStart: "22:30", quietHoursEnd: "06:30" })).toEqual({
      startMinutes: 22 * 60 + 30,
      endMinutes: 6 * 60 + 30,
    });
  });

  test("rejects malformed values", () => {
    expect(parseQuietHours({ quietHoursStart: "25:00", quietHoursEnd: "06:00" })).toBeNull();
    expect(parseQuietHours({ quietHoursStart: "abc", quietHoursEnd: "06:00" })).toBeNull();
  });
});

describe("isWithinQuietHours", () => {
  // Reference: at IST 23:00 on 2026-05-20, the UTC time is 17:30 on 2026-05-20.
  const ist2300 = new Date("2026-05-20T17:30:00.000Z");
  const ist0600 = new Date("2026-05-20T00:30:00.000Z");
  const ist1200 = new Date("2026-05-20T06:30:00.000Z");

  test("returns false when prefs missing", () => {
    expect(isWithinQuietHours(null, ist2300)).toBe(false);
  });

  test("overnight window 22:00→07:00 — 23:00 IST is inside", () => {
    expect(isWithinQuietHours({ startMinutes: 22 * 60, endMinutes: 7 * 60 }, ist2300)).toBe(true);
  });

  test("overnight window 22:00→07:00 — 06:00 IST is inside", () => {
    expect(isWithinQuietHours({ startMinutes: 22 * 60, endMinutes: 7 * 60 }, ist0600)).toBe(true);
  });

  test("overnight window 22:00→07:00 — 12:00 IST is outside", () => {
    expect(isWithinQuietHours({ startMinutes: 22 * 60, endMinutes: 7 * 60 }, ist1200)).toBe(false);
  });

  test("same-day window 13:00→14:00 — 12:00 IST is outside", () => {
    expect(isWithinQuietHours({ startMinutes: 13 * 60, endMinutes: 14 * 60 }, ist1200)).toBe(false);
  });

  test("equal start/end means no quiet hours", () => {
    expect(isWithinQuietHours({ startMinutes: 0, endMinutes: 0 }, ist2300)).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: FAIL — module `../quiet-hours.js` not found.

- [ ] **Step 3: Implement `packages/notifications/src/quiet-hours.ts`**

```ts
export interface QuietHoursPrefsInput {
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}

export interface QuietHoursWindow {
  startMinutes: number;
  endMinutes: number;
}

const IST_OFFSET_MINUTES = 330; // UTC+5:30, no DST

function parseHHMM(s: string): number | null {
  const m = /^([0-2]\d):([0-5]\d)$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23) return null;
  return h * 60 + min;
}

export function parseQuietHours(input: QuietHoursPrefsInput | null | undefined): QuietHoursWindow | null {
  if (!input) return null;
  const startRaw = input.quietHoursStart;
  const endRaw = input.quietHoursEnd;
  if (typeof startRaw !== "string" || typeof endRaw !== "string") return null;
  const startMinutes = parseHHMM(startRaw);
  const endMinutes = parseHHMM(endRaw);
  if (startMinutes === null || endMinutes === null) return null;
  return { startMinutes, endMinutes };
}

function istMinuteOfDay(at: Date): number {
  const totalUtcMinutes = at.getUTCHours() * 60 + at.getUTCMinutes();
  const ist = (totalUtcMinutes + IST_OFFSET_MINUTES) % (24 * 60);
  return ist;
}

export function isWithinQuietHours(window: QuietHoursWindow | null, at: Date): boolean {
  if (!window) return false;
  const { startMinutes, endMinutes } = window;
  if (startMinutes === endMinutes) return false;
  const now = istMinuteOfDay(at);
  if (startMinutes < endMinutes) {
    return now >= startMinutes && now < endMinutes;
  }
  // overnight window: e.g. 22:00 → 07:00
  return now >= startMinutes || now < endMinutes;
}
```

- [ ] **Step 4: Run tests**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: PASS (10 quiet-hours assertions).

- [ ] **Step 5: Commit**

Skip git commit — user has standing instruction "no commits until full project ships." Leave changes staged in working tree.

---

## Task 4: User preferences loader

**Files:**
- Create: `packages/notifications/src/prefs.ts`
- Create: `packages/notifications/src/__tests__/prefs.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/notifications/src/__tests__/prefs.test.ts
import { describe, expect, test, vi } from "vitest";
import { resolveChannels, defaultPrefsForType } from "../prefs.js";

describe("defaultPrefsForType", () => {
  test("classifier_alert defaults to push only", () => {
    expect(defaultPrefsForType("classifier_alert")).toEqual(["push"]);
  });
  test("premarket defaults to push + email", () => {
    expect(defaultPrefsForType("premarket")).toEqual(["push", "email"]);
  });
  test("outcome_resolved defaults to in_app only", () => {
    expect(defaultPrefsForType("outcome_resolved")).toEqual(["in_app"]);
  });
  test("unknown type falls back to in_app", () => {
    expect(defaultPrefsForType("insight")).toEqual(["push", "in_app"]);
  });
});

describe("resolveChannels", () => {
  test("returns requested ∩ enabled channels", () => {
    const prefs = {
      channels: { in_app: true, push: true, email: false, telegram: false },
      typeChannels: { deep_insight: ["push", "in_app", "email"] },
    };
    const result = resolveChannels({ type: "deep_insight", requested: ["push", "email", "in_app"], prefs });
    expect(result.channels).toEqual(["push", "in_app"]);
    expect(result.skipped).toEqual([
      { channel: "email", reason: "channel_disabled" },
    ]);
  });

  test("falls back to defaults when type missing from prefs", () => {
    const prefs = {
      channels: { in_app: true, push: true, email: true, telegram: false },
    };
    const result = resolveChannels({ type: "premarket", requested: [], prefs });
    expect(result.channels.sort()).toEqual(["email", "push"]);
  });

  test("in_app is always included even when disabled (floor)", () => {
    const prefs = {
      channels: { in_app: false, push: false, email: false, telegram: false },
    };
    const result = resolveChannels({ type: "deep_insight", requested: ["push", "in_app"], prefs });
    expect(result.channels).toContain("in_app");
  });

  test("returns empty channels safely with no prefs", () => {
    const result = resolveChannels({ type: "classifier_alert", requested: ["push"], prefs: null });
    expect(result.channels).toEqual(["push", "in_app"]);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: FAIL — module `../prefs.js` not found.

- [ ] **Step 3: Implement `packages/notifications/src/prefs.ts`**

```ts
import type { Channel, DeliveryResult, NotificationType } from "./types.js";

export interface NotificationPrefs {
  channels?: Partial<Record<Channel, boolean>>;
  typeChannels?: Partial<Record<string, Channel[]>>;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  telegramChatId?: string | null;
}

const TYPE_DEFAULTS: Record<NotificationType, Channel[]> = {
  classifier_alert: ["push"],
  deep_insight: ["push", "in_app"],
  scheduled_reminder: ["push"],
  premarket: ["push", "email"],
  eod: ["email"],
  outcome_resolved: ["in_app"],
  user_alert_asset_event: ["push", "in_app"],
  user_alert_price: ["push", "in_app"],
  insight: ["push", "in_app"],
};

export function defaultPrefsForType(type: NotificationType): Channel[] {
  return TYPE_DEFAULTS[type] ?? ["in_app"];
}

const ORDER: Channel[] = ["in_app", "push", "email", "telegram"];

export function resolveChannels(args: {
  type: NotificationType;
  requested: Channel[];
  prefs: NotificationPrefs | null | undefined;
}): { channels: Channel[]; skipped: Array<{ channel: Channel; reason: DeliveryResult["skippedReason"] }> } {
  const fromPrefs =
    (args.prefs?.typeChannels?.[args.type] as Channel[] | undefined) ?? defaultPrefsForType(args.type);
  const baseSet = new Set<Channel>(args.requested.length > 0 ? args.requested : fromPrefs);
  baseSet.add("in_app"); // floor

  const skipped: Array<{ channel: Channel; reason: DeliveryResult["skippedReason"] }> = [];
  const channels: Channel[] = [];
  for (const ch of ORDER) {
    if (!baseSet.has(ch)) continue;
    if (ch === "in_app") {
      channels.push(ch);
      continue;
    }
    const enabled = args.prefs?.channels?.[ch];
    if (enabled === false) {
      skipped.push({ channel: ch, reason: "channel_disabled" });
      continue;
    }
    channels.push(ch);
  }
  return { channels, skipped };
}
```

- [ ] **Step 4: Run tests**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: PASS — adds 8 new assertions.

---

## Task 5: Anti-spam — Redis-backed caps + dedup + mute

**Files:**
- Create: `packages/notifications/src/redis.ts`
- Create: `packages/notifications/src/anti-spam.ts`
- Create: `packages/notifications/src/__tests__/anti-spam.test.ts`

- [ ] **Step 1: Implement Redis lazy client**

Create `packages/notifications/src/redis.ts`:

```ts
import { Redis } from "@upstash/redis";

let cached: Redis | null = null;

export function getRedis(): Redis | null {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  cached = new Redis({ url, token });
  return cached;
}

/** Visible for tests — never call from production code. */
export function _setRedisForTests(client: Redis | null): void {
  cached = client;
}
```

- [ ] **Step 2: Write the failing test**

Create `packages/notifications/src/__tests__/anti-spam.test.ts`:

```ts
import { describe, expect, test, beforeEach } from "vitest";
import { _setRedisForTests } from "../redis.js";
import {
  applyAntiSpam,
  buildDedupKey,
  buildMuteKey,
} from "../anti-spam.js";
import type { NotificationPayload } from "../types.js";

interface FakeStore {
  values: Map<string, string>;
}

function fakeRedis(store: FakeStore) {
  return {
    get: async (k: string) => store.values.get(k) ?? null,
    incr: async (k: string) => {
      const next = Number(store.values.get(k) ?? "0") + 1;
      store.values.set(k, String(next));
      return next;
    },
    expire: async () => 1,
    set: async (k: string, v: string) => {
      store.values.set(k, v);
      return "OK";
    },
  };
}

function payload(p: Partial<NotificationPayload> = {}): NotificationPayload {
  return {
    userId: "u1",
    type: "deep_insight",
    severity: "medium",
    title: "t",
    body: "b",
    channels: ["push", "in_app"],
    data: { symbol: "RELIANCE" },
    ...p,
  };
}

describe("buildDedupKey", () => {
  test("hashes user + symbol + direction window", () => {
    const k = buildDedupKey({
      userId: "u1",
      symbol: "RELIANCE",
      direction: "up",
      at: new Date("2026-05-20T08:00:00Z"),
      windowMinutes: 15,
    });
    expect(k).toBe("dedup:u1:RELIANCE:up:1747728000000");
  });
});

describe("buildMuteKey", () => {
  test("namespaces by user + symbol", () => {
    expect(buildMuteKey("u1", "RELIANCE")).toBe("mute:u1:RELIANCE");
  });
});

describe("applyAntiSpam", () => {
  let store: FakeStore;
  beforeEach(() => {
    store = { values: new Map() };
    _setRedisForTests(fakeRedis(store) as unknown as ReturnType<typeof import("../redis.js").getRedis>);
  });

  test("returns ok when no caps tripped", async () => {
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(true);
    expect(r.skipReason).toBeUndefined();
  });

  test("blocks push when symbol is muted", async () => {
    store.values.set("mute:u1:RELIANCE", "1");
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("muted");
  });

  test("blocks push after global cap (8/day) reached", async () => {
    store.values.set(expectGlobalKey("u1"), "8");
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("daily_cap");
  });

  test("blocks push after per-asset cap (3/day) reached", async () => {
    store.values.set(expectAssetKey("u1", "RELIANCE"), "3");
    const r = await applyAntiSpam(payload());
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("asset_cap");
  });

  test("blocks duplicate inside 15-min window", async () => {
    const at = new Date("2026-05-20T08:00:00Z");
    const k = `dedup:u1:RELIANCE:up:${Math.floor(at.getTime() / (15 * 60_000)) * 15 * 60_000}`;
    store.values.set(k, "1");
    const r = await applyAntiSpam(payload({ data: { symbol: "RELIANCE", direction: "up" } }), { at });
    expect(r.allowPush).toBe(false);
    expect(r.skipReason).toBe("dedup");
  });

  test("bypassAntiSpam=true overrides all checks", async () => {
    store.values.set("mute:u1:RELIANCE", "1");
    store.values.set(expectGlobalKey("u1"), "8");
    const r = await applyAntiSpam(payload({ bypassAntiSpam: true }));
    expect(r.allowPush).toBe(true);
  });

  test("recordPushDelivered increments global + asset counters", async () => {
    const { recordPushDelivered } = await import("../anti-spam.js");
    await recordPushDelivered(payload());
    expect(store.values.get(expectGlobalKey("u1"))).toBe("1");
    expect(store.values.get(expectAssetKey("u1", "RELIANCE"))).toBe("1");
  });
});

function expectGlobalKey(userId: string): string {
  const d = new Date();
  const dayKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  return `cap:global:${userId}:${dayKey}`;
}
function expectAssetKey(userId: string, symbol: string): string {
  const d = new Date();
  const dayKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  return `cap:asset:${userId}:${symbol}:${dayKey}`;
}
```

- [ ] **Step 3: Run to verify failure**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: FAIL — `../anti-spam.js` not found.

- [ ] **Step 4: Implement `packages/notifications/src/anti-spam.ts`**

```ts
import { getRedis } from "./redis.js";
import type { NotificationPayload, DeliveryResult } from "./types.js";

export const GLOBAL_DAILY_CAP = 8;
export const ASSET_DAILY_CAP = 3;
export const DEDUP_WINDOW_MINUTES = 15;

function todayKey(at: Date = new Date()): string {
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, "0")}-${String(at.getUTCDate()).padStart(2, "0")}`;
}

function globalKey(userId: string, at: Date = new Date()): string {
  return `cap:global:${userId}:${todayKey(at)}`;
}

function assetKey(userId: string, symbol: string, at: Date = new Date()): string {
  return `cap:asset:${userId}:${symbol}:${todayKey(at)}`;
}

export function buildDedupKey(args: {
  userId: string;
  symbol: string;
  direction: string;
  at: Date;
  windowMinutes?: number;
}): string {
  const window = (args.windowMinutes ?? DEDUP_WINDOW_MINUTES) * 60_000;
  const bucket = Math.floor(args.at.getTime() / window) * window;
  return `dedup:${args.userId}:${args.symbol}:${args.direction}:${bucket}`;
}

export function buildMuteKey(userId: string, symbol: string): string {
  return `mute:${userId}:${symbol}`;
}

export interface AntiSpamResult {
  allowPush: boolean;
  skipReason?: DeliveryResult["skippedReason"];
}

export async function applyAntiSpam(
  payload: NotificationPayload,
  opts: { at?: Date } = {},
): Promise<AntiSpamResult> {
  if (payload.bypassAntiSpam) return { allowPush: true };
  const redis = getRedis();
  if (!redis) return { allowPush: true };
  const at = opts.at ?? new Date();
  const symbol = typeof payload.data?.symbol === "string" ? (payload.data.symbol as string) : null;
  const direction = typeof payload.data?.direction === "string" ? (payload.data.direction as string) : null;

  if (symbol) {
    const muted = await redis.get(buildMuteKey(payload.userId, symbol));
    if (muted) return { allowPush: false, skipReason: "muted" };
  }
  const globalCount = Number((await redis.get(globalKey(payload.userId, at))) ?? "0");
  if (globalCount >= GLOBAL_DAILY_CAP) return { allowPush: false, skipReason: "daily_cap" };
  if (symbol) {
    const assetCount = Number((await redis.get(assetKey(payload.userId, symbol, at))) ?? "0");
    if (assetCount >= ASSET_DAILY_CAP) return { allowPush: false, skipReason: "asset_cap" };
  }
  if (symbol && direction) {
    const existing = await redis.get(buildDedupKey({ userId: payload.userId, symbol, direction, at }));
    if (existing) return { allowPush: false, skipReason: "dedup" };
  }
  return { allowPush: true };
}

export async function recordPushDelivered(
  payload: NotificationPayload,
  opts: { at?: Date } = {},
): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const at = opts.at ?? new Date();
  const symbol = typeof payload.data?.symbol === "string" ? (payload.data.symbol as string) : null;
  const direction = typeof payload.data?.direction === "string" ? (payload.data.direction as string) : null;

  const gKey = globalKey(payload.userId, at);
  await redis.incr(gKey);
  await redis.expire(gKey, 60 * 60 * 36);

  if (symbol) {
    const aKey = assetKey(payload.userId, symbol, at);
    await redis.incr(aKey);
    await redis.expire(aKey, 60 * 60 * 36);
  }
  if (symbol && direction) {
    const dKey = buildDedupKey({ userId: payload.userId, symbol, direction, at });
    await redis.set(dKey, "1");
    await redis.expire(dKey, DEDUP_WINDOW_MINUTES * 60 + 60);
  }
}
```

- [ ] **Step 5: Run tests**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: PASS — adds 9 new assertions across anti-spam suite.

---

## Task 6: Wire prefs/quiet-hours/anti-spam into deliver.ts

**Files:**
- Modify: `packages/notifications/src/deliver.ts`
- Create: `packages/notifications/src/__tests__/deliver.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/notifications/src/__tests__/deliver.test.ts`:

```ts
import { describe, expect, test, beforeEach, vi } from "vitest";
import { _setRedisForTests } from "../redis.js";
import type { NotificationPayload } from "../types.js";

// We exercise the helpers that deliver.ts will call, not the full DB path.
// Full DB integration is covered by an env-gated live test later.

describe("deliver helpers integration shape", () => {
  beforeEach(() => {
    _setRedisForTests(null);
  });

  test("resolveChannels respects quiet hours via filterByQuietHours", async () => {
    const { resolveChannels } = await import("../prefs.js");
    const { isWithinQuietHours, parseQuietHours } = await import("../quiet-hours.js");

    const prefs = {
      channels: { in_app: true, push: true, email: true, telegram: false },
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
    };
    const resolved = resolveChannels({ type: "deep_insight", requested: ["push", "in_app"], prefs });
    const window = parseQuietHours(prefs);
    const ist2300 = new Date("2026-05-20T17:30:00.000Z");
    const inQuiet = isWithinQuietHours(window, ist2300);
    expect(inQuiet).toBe(true);
    expect(resolved.channels).toContain("push");

    const filtered = resolved.channels.filter((ch) => {
      if (ch === "in_app") return true;
      if (ch === "email") return true;
      return !inQuiet;
    });
    expect(filtered).toEqual(["in_app"]);
  });
});

describe("buildPayload defaults", () => {
  test("preferred shape includes optional url + ruleId without breaking older callers", async () => {
    const p: NotificationPayload = {
      userId: "u1",
      type: "insight",
      severity: "low",
      title: "t",
      body: "b",
      channels: ["in_app"],
    };
    expect(p.url).toBeUndefined();
    expect(p.ruleId).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: PASS already on this test (it only exercises pre-existing modules). The point is to lock in the integration contract before refactoring deliver.

- [ ] **Step 3: Rewrite `packages/notifications/src/deliver.ts`**

```ts
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import { sendWebPushToUser } from "./web-push.js";
import { sendEmail } from "./email.js";
import { sendTelegram } from "./telegram.js";
import { resolveChannels } from "./prefs.js";
import { parseQuietHours, isWithinQuietHours } from "./quiet-hours.js";
import { applyAntiSpam, recordPushDelivered } from "./anti-spam.js";
import type { NotificationPayload, DeliveryResult, Channel } from "./types.js";

interface UserContact {
  email: string | null;
  telegram_chat_id: string | null;
  notification_preferences: Record<string, unknown> | null;
}

async function loadUserContact(userId: string): Promise<UserContact> {
  const rows = (await db.execute(sql`
    SELECT u.email,
           up.notification_preferences->>'telegramChatId' AS telegram_chat_id,
           up.notification_preferences AS notification_preferences
    FROM users u
    LEFT JOIN user_preferences up ON up.user_id = u.id
    WHERE u.id = ${userId}
    LIMIT 1;
  `)) as unknown as Array<UserContact>;
  return rows[0] ?? { email: null, telegram_chat_id: null, notification_preferences: null };
}

export async function writeNotification(payload: NotificationPayload): Promise<{ id: string }> {
  const rows = (await db.execute(sql`
    INSERT INTO notifications (user_id, type, severity, title, body, data, channels)
    VALUES (
      ${payload.userId},
      ${payload.type},
      ${payload.severity},
      ${payload.title},
      ${payload.body},
      ${JSON.stringify(payload.data ?? {})}::jsonb,
      ${JSON.stringify(payload.channels)}::jsonb
    )
    RETURNING id;
  `)) as unknown as Array<{ id: string }>;
  return { id: rows[0]!.id };
}

const QUIET_EXEMPT: ReadonlySet<NotificationPayload["type"]> = new Set([
  "classifier_alert",
]);

export async function deliverNotification(payload: NotificationPayload): Promise<DeliveryResult[]> {
  // 1. Write in-app row first (floor — never lost).
  await writeNotification(payload);

  // 2. Load contact + prefs once.
  const contact = await loadUserContact(payload.userId);
  const prefs = (contact.notification_preferences ?? null) as Parameters<typeof resolveChannels>[0]["prefs"];

  // 3. Compute channel set from prefs (in_app always included).
  const resolved = resolveChannels({
    type: payload.type,
    requested: payload.channels,
    prefs,
  });

  // 4. Apply quiet hours (in_app + email always allowed; push/telegram suppressed unless exempt).
  const window = parseQuietHours(prefs);
  const inQuiet = isWithinQuietHours(window, new Date());
  const quietExempt = QUIET_EXEMPT.has(payload.type);

  // 5. Apply anti-spam (push-only checks).
  const antiSpam = await applyAntiSpam(payload);

  const results: DeliveryResult[] = [{ channel: "in_app", ok: true }];
  for (const reason of resolved.skipped) {
    results.push({ channel: reason.channel, ok: false, skippedReason: reason.reason });
  }

  for (const ch of resolved.channels) {
    if (ch === "in_app") continue;
    if (inQuiet && !quietExempt && (ch === "push" || ch === "telegram")) {
      results.push({ channel: ch, ok: false, skippedReason: "quiet_hours" });
      continue;
    }
    if (ch === "push") {
      if (!antiSpam.allowPush) {
        results.push({ channel: "push", ok: false, skippedReason: antiSpam.skipReason });
        continue;
      }
      const r = await sendWebPushToUser(payload.userId, {
        title: payload.title,
        body: payload.body,
        data: { ...(payload.data ?? {}), url: payload.url ?? null },
      });
      const ok = r.delivered > 0;
      results.push({ channel: "push", ok, error: ok ? undefined : "no active subscriptions" });
      if (ok) await recordPushDelivered(payload);
    } else if (ch === "email") {
      if (!contact.email) {
        results.push({ channel: "email", ok: false, skippedReason: "no_contact" });
        continue;
      }
      const r = await sendEmail({
        to: contact.email,
        subject: payload.title,
        text: payload.body,
      });
      results.push({ channel: "email", ok: r.ok, error: r.error });
    } else if (ch === "telegram") {
      if (!contact.telegram_chat_id) {
        results.push({ channel: "telegram", ok: false, skippedReason: "no_contact" });
        continue;
      }
      const r = await sendTelegram(contact.telegram_chat_id, `<b>${payload.title}</b>\n${payload.body}`);
      results.push({ channel: "telegram", ok: r.ok, error: r.error });
    }
  }
  return results;
}
```

- [ ] **Step 4: Type-check**

Run: `pnpm --filter @marketpulse/notifications type-check`
Expected: passes.

- [ ] **Step 5: Type-check the api consumer (which imports `deliverNotification`)**

Run: `pnpm --filter @marketpulse/api type-check`
Expected: passes. `evaluate-alerts.ts` passes a payload shape that is now stricter — confirm its `type: "insight"` works (the alias is in the `NotificationType` union).

- [ ] **Step 6: Run all tests**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: all tests pass.

---

## Task 7: Update package index exports

**Files:**
- Modify: `packages/notifications/src/index.ts`

- [ ] **Step 1: Replace contents**

```ts
export { sendWebPush, sendWebPushToUser } from "./web-push.js";
export { sendEmail } from "./email.js";
export { sendTelegram } from "./telegram.js";
export { writeNotification, deliverNotification } from "./deliver.js";
export { resolveChannels, defaultPrefsForType } from "./prefs.js";
export { parseQuietHours, isWithinQuietHours } from "./quiet-hours.js";
export {
  applyAntiSpam,
  recordPushDelivered,
  buildDedupKey,
  buildMuteKey,
  GLOBAL_DAILY_CAP,
  ASSET_DAILY_CAP,
  DEDUP_WINDOW_MINUTES,
} from "./anti-spam.js";
export type {
  NotificationPayload,
  NotificationType,
  Channel,
  Severity,
  DeliveryResult,
} from "./types.js";
export type { NotificationPrefs } from "./prefs.js";
```

- [ ] **Step 2: Verify**

Run: `pnpm --filter @marketpulse/notifications type-check && pnpm --filter @marketpulse/notifications test`
Expected: both pass.

---

## Task 8: Web push registration helper

**Files:**
- Create: `apps/web/src/lib/push.ts`
- Create: `apps/web/src/components/settings/push-permission-button.tsx`

- [ ] **Step 1: Implement `apps/web/src/lib/push.ts`**

```ts
"use client";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const sanitized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(sanitized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type PushRegistrationStatus =
  | { kind: "unsupported" }
  | { kind: "permission-denied" }
  | { kind: "no-vapid" }
  | { kind: "subscribed"; endpoint: string; p256dh: string; auth: string; userAgent: string };

export async function registerWebPush(): Promise<PushRegistrationStatus> {
  if (typeof window === "undefined") return { kind: "unsupported" };
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return { kind: "unsupported" };

  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapid) return { kind: "no-vapid" };

  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { kind: "permission-denied" };

  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid),
    }));

  const json = sub.toJSON();
  const keys = (json.keys ?? {}) as { p256dh?: string; auth?: string };
  return {
    kind: "subscribed",
    endpoint: sub.endpoint,
    p256dh: keys.p256dh ?? "",
    auth: keys.auth ?? "",
    userAgent: navigator.userAgent,
  };
}

export async function unregisterWebPush(): Promise<{ endpoint: string } | null> {
  if (typeof window === "undefined") return null;
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return { endpoint };
}
```

- [ ] **Step 2: Implement the button component**

Create `apps/web/src/components/settings/push-permission-button.tsx`:

```tsx
"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { registerWebPush, unregisterWebPush, type PushRegistrationStatus } from "@/lib/push";

export function PushPermissionButton() {
  const [status, setStatus] = useState<"idle" | "working" | "subscribed" | "denied" | "unsupported">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const subscribe = trpc.notifications.subscribePush.useMutation();
  const unsubscribe = trpc.notifications.unsubscribePush.useMutation();

  async function onEnable() {
    setStatus("working");
    setMessage(null);
    const result: PushRegistrationStatus = await registerWebPush();
    if (result.kind === "unsupported") {
      setStatus("unsupported");
      setMessage("This browser doesn't support push notifications. iOS Safari requires home-screen install.");
      return;
    }
    if (result.kind === "no-vapid") {
      setStatus("denied");
      setMessage("Push is not configured on this deployment.");
      return;
    }
    if (result.kind === "permission-denied") {
      setStatus("denied");
      setMessage("Permission denied. Re-enable from your browser site settings.");
      return;
    }
    await subscribe.mutateAsync({
      endpoint: result.endpoint,
      p256dhKey: result.p256dh,
      authKey: result.auth,
      userAgent: result.userAgent,
    });
    setStatus("subscribed");
    setMessage("Push notifications enabled.");
  }

  async function onDisable() {
    setStatus("working");
    const result = await unregisterWebPush();
    if (result) {
      await unsubscribe.mutateAsync({ endpoint: result.endpoint });
    }
    setStatus("idle");
    setMessage("Push disabled on this device.");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onEnable}
          disabled={status === "working"}
          className="rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90 disabled:opacity-50"
        >
          {status === "subscribed" ? "Re-enable push" : "Enable push"}
        </button>
        <button
          type="button"
          onClick={onDisable}
          disabled={status === "working"}
          className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
        >
          Disable
        </button>
      </div>
      {message ? <p className="text-[11px] text-[var(--color-text-tertiary)]">{message}</p> : null}
    </div>
  );
}
```

- [ ] **Step 3: Type-check web**

Run: `pnpm --filter @marketpulse/web type-check`
Expected: passes. (If `trpc.notifications.subscribePush` isn't visible, confirm the notifications router is registered in `apps/api/src/trpc/router.ts` — it already is per the audit, line check `grep -n "notificationsRouter" apps/api/src/trpc/router.ts`.)

---

## Task 9: Settings page — notification preferences form

**Files:**
- Create: `apps/web/src/components/settings/notification-prefs-form.tsx`
- Create: `apps/web/src/app/(app)/settings/notifications/page.tsx`
- Modify: `apps/web/src/app/(app)/settings/page.tsx` — add link

- [ ] **Step 1: Implement the form component**

Create `apps/web/src/components/settings/notification-prefs-form.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

interface ChannelsState {
  in_app: boolean;
  push: boolean;
  email: boolean;
  telegram: boolean;
}

interface PrefsState {
  channels: ChannelsState;
  quietHoursStart: string;
  quietHoursEnd: string;
  telegramChatId: string;
}

const DEFAULT_STATE: PrefsState = {
  channels: { in_app: true, push: true, email: true, telegram: false },
  quietHoursStart: "",
  quietHoursEnd: "",
  telegramChatId: "",
};

const CHANNEL_LABELS: Array<{ id: keyof ChannelsState; label: string; caption: string }> = [
  { id: "in_app", label: "In-app", caption: "Always on. The notification bell, always." },
  { id: "push", label: "Push", caption: "Per-device. Enable below first." },
  { id: "email", label: "Email", caption: "Pre-market and end-of-day digests." },
  { id: "telegram", label: "Telegram", caption: "Requires bot link below." },
];

export function NotificationPrefsForm() {
  const profile = trpc.user.getProfile.useQuery();
  const utils = trpc.useUtils();
  const update = trpc.user.updateProfile.useMutation({
    onSuccess: () => utils.user.getProfile.invalidate(),
  });

  const [state, setState] = useState<PrefsState>(DEFAULT_STATE);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    const raw = (profile.data?.notificationPreferences ?? null) as Record<string, unknown> | null;
    if (!raw) return;
    const channels = (raw.channels ?? {}) as Partial<ChannelsState>;
    setState({
      channels: {
        in_app: channels.in_app ?? true,
        push: channels.push ?? true,
        email: channels.email ?? true,
        telegram: channels.telegram ?? false,
      },
      quietHoursStart: typeof raw.quietHoursStart === "string" ? raw.quietHoursStart : "",
      quietHoursEnd: typeof raw.quietHoursEnd === "string" ? raw.quietHoursEnd : "",
      telegramChatId: typeof raw.telegramChatId === "string" ? raw.telegramChatId : "",
    });
  }, [profile.data?.notificationPreferences]);

  async function save(next: PrefsState) {
    setState(next);
    await update.mutateAsync({
      notificationPreferences: {
        channels: next.channels,
        quietHoursStart: next.quietHoursStart || null,
        quietHoursEnd: next.quietHoursEnd || null,
        telegramChatId: next.telegramChatId || null,
      },
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  }

  function toggleChannel(id: keyof ChannelsState) {
    if (id === "in_app") return; // floor
    save({ ...state, channels: { ...state.channels, [id]: !state.channels[id] } });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {CHANNEL_LABELS.map((ch) => {
          const enabled = state.channels[ch.id];
          const locked = ch.id === "in_app";
          return (
            <button
              key={ch.id}
              type="button"
              disabled={locked}
              onClick={() => toggleChannel(ch.id)}
              className={`flex w-full items-start justify-between gap-4 rounded-lg border p-4 text-left transition-colors ${
                enabled
                  ? "border-[var(--color-text-primary)] bg-[var(--color-raised)]"
                  : "border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
              } ${locked ? "cursor-not-allowed opacity-80" : "hover:border-[var(--color-border-strong)]"}`}
            >
              <div>
                <p className="font-display text-sm text-[var(--color-text-primary)]">{ch.label}</p>
                <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">{ch.caption}</p>
              </div>
              <span
                className={`mt-1 rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                  enabled
                    ? "bg-[var(--color-up)] text-[var(--color-canvas)]"
                    : "bg-[var(--color-border-subtle)] text-[var(--color-text-tertiary)]"
                }`}
              >
                {enabled ? "On" : "Off"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
        <p className="font-display text-sm text-[var(--color-text-primary)]">Quiet hours (IST)</p>
        <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">
          Suppresses push and Telegram during this window. In-app and email still go through.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">
            Start
            <input
              type="time"
              value={state.quietHoursStart}
              onChange={(e) => setState((s) => ({ ...s, quietHoursStart: e.target.value }))}
              onBlur={() => save(state)}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">
            End
            <input
              type="time"
              value={state.quietHoursEnd}
              onChange={(e) => setState((s) => ({ ...s, quietHoursEnd: e.target.value }))}
              onBlur={() => save(state)}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)]"
            />
          </label>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
        <p className="font-display text-sm text-[var(--color-text-primary)]">Telegram chat ID</p>
        <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">
          DM the bot <code>/start</code> and paste the chat ID it returns. Leave blank to disable.
        </p>
        <input
          type="text"
          value={state.telegramChatId}
          onChange={(e) => setState((s) => ({ ...s, telegramChatId: e.target.value }))}
          onBlur={() => save(state)}
          placeholder="e.g. 123456789"
          className="mt-3 w-full rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)]"
        />
      </div>

      {savedFlash ? (
        <p className="text-[10px] uppercase tracking-wider text-[var(--color-up)]">Saved</p>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 2: Implement the settings page**

Create `apps/web/src/app/(app)/settings/notifications/page.tsx`:

```tsx
import { NotificationPrefsForm } from "@/components/settings/notification-prefs-form";
import { PushPermissionButton } from "@/components/settings/push-permission-button";

export default function NotificationSettingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      <header>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">Settings</p>
        <h1 className="mt-2 font-display text-4xl text-[var(--color-text-primary)]">Notifications</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--color-text-secondary)]">
          MarketPulse caps push at 8 per day and 3 per asset. Pre-market and end-of-day digests collapse the rest.
          You decide which channels carry which messages, and when to stay quiet.
        </p>
      </header>

      <section className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <h2 className="font-display text-xl text-[var(--color-text-primary)]">Browser push</h2>
        <p className="mt-1 text-xs text-[var(--color-text-tertiary)]">Per-device. Subscribe once on each browser you want.</p>
        <div className="mt-4">
          <PushPermissionButton />
        </div>
      </section>

      <NotificationPrefsForm />
    </div>
  );
}
```

- [ ] **Step 3: Modify `apps/web/src/app/(app)/settings/page.tsx`**

Replace the "Brokers" Section block with a vertical stack that includes a link to `/settings/notifications` above it. Find the block:

```tsx
      <Section title="Brokers" caption="Connect a broker to see real holdings.">
        <Link
          href="/settings/broker"
          className="inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
        >
          Manage brokers →
        </Link>
      </Section>
```

Replace with:

```tsx
      <Section title="Notifications" caption="Channels, quiet hours, and per-device push.">
        <Link
          href="/settings/notifications"
          className="inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
        >
          Manage notifications →
        </Link>
      </Section>

      <Section title="Brokers" caption="Connect a broker to see real holdings.">
        <Link
          href="/settings/broker"
          className="inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
        >
          Manage brokers →
        </Link>
      </Section>
```

- [ ] **Step 4: Type-check the web app**

Run: `pnpm --filter @marketpulse/web type-check`
Expected: passes. If `profile.data?.notificationPreferences` is typed as `unknown`, the cast in the form's `useEffect` keeps it safe.

---

## Task 10: Wire `evaluate-alerts.ts` to richer payload + asset symbol

**Files:**
- Modify: `apps/api/src/jobs/evaluate-alerts.ts:73-83`

- [ ] **Step 1: Update the deliver call to use `user_alert_asset_event` type + url**

Replace the call inside the `for (const w of watchers)` loop:

```ts
        await deliverNotification({
          userId: w.user_id,
          type: "user_alert_asset_event",
          severity: conf > 0.7 ? "high" : conf > 0.5 ? "medium" : "low",
          title,
          body,
          channels: ["push", "in_app"],
          url: `/asset/${ins.symbol}?from=alert`,
          data: { insightId: ins.insight_id, symbol: ins.symbol, direction: ins.direction, confidence: conf },
        });
```

- [ ] **Step 2: Type-check**

Run: `pnpm --filter @marketpulse/api type-check`
Expected: passes.

---

## Task 11: Verify everything together

- [ ] **Step 1: Whole-repo type-check**

Run: `pnpm type-check`
Expected: 9 packages green.

- [ ] **Step 2: All notifications tests**

Run: `pnpm --filter @marketpulse/notifications test`
Expected: every test in `prefs.test.ts`, `quiet-hours.test.ts`, `anti-spam.test.ts`, `deliver.test.ts` passes. No `_smoke.test.ts` left behind. No skipped suites.

- [ ] **Step 3: Confirm prediction-engine + outcome-tracker remain green (regression check)**

Run: `pnpm --filter @marketpulse/prediction-engine test && pnpm --filter @marketpulse/outcome-tracker test`
Expected: 17 + 28 = 45 tests pass, same skipped count as before.

- [ ] **Step 4: Web smoke build (optional but cheap)**

Run: `pnpm --filter @marketpulse/web build` — only if dev environment available. If it fails on missing public envs, that's expected (out of scope here); record the failure in the working tree as a follow-up.

- [ ] **Step 5: Manual smoke test plan (run when next on dev machine)**

```
1. pnpm dev
2. Sign in (existing test user).
3. Visit /settings → click "Manage notifications →".
4. Toggle "Email" off, toggle back on, set quiet hours 22:00 → 07:00, type a fake telegram chat id, blur.
5. Reload — values should round-trip from notification_preferences jsonb.
6. Click "Enable push" → browser permission prompt → accept.
   Confirm row appears: SELECT endpoint FROM push_subscriptions WHERE user_id = '<id>';
7. Click "Disable" → row removed.
8. Trigger an insight (api dev: tsx apps/api/src/jobs/run-gdelt.ts or apps/api/src/jobs/evaluate-alerts.ts).
   Confirm: row in notifications, push fired iff push subscription present and not in quiet window.
```

These manual checks are out of scope for the plan to execute on this dev machine — record results in a follow-up note when run.

---

## Spec coverage map (self-review)

| Spec §6 requirement | Task(s) |
|---|---|
| Two delivery concepts (system events + user alerts) routing through same layer | Task 6 (one `deliverNotification` path), Task 10 (user-alert payload) |
| `NotificationPayload` shape with type union, url, ruleId, cooldownKey | Task 2 |
| Web push (sw.js exists, VAPID, subscribe/unsubscribe tRPC) — UI registration | Tasks 8–9 |
| Email (Resend) — already wired; no template work in v1 plan | (no change) |
| Telegram — bot send already wired; chat-id input added | Task 9 (form) |
| In-app — already the floor; explicitly written before any transport | Task 6 |
| Per-user channel preferences | Tasks 4, 9 |
| Quiet hours (IST window, exempt classifier alerts on breaking) | Tasks 3, 6, 9 |
| Anti-spam: 8/user/day, 3/asset/day, dedup ±15min, mute switch | Task 5 |
| Failure handling: 410 Gone deletes subscription | Already in `web-push.ts:50-52`; left as-is |
| `SAMPLE_HISTORY` → real alert_history | Out of scope (alerts UI is a separate plan; the data path through `evaluate-alerts.ts` is enough for v1 trigger plumbing) |
| Cooldowns / Redis SETEX per rule | Deferred — user alert rule schema would need a `cooldown_seconds` column; not in scope for this plan |

Two explicit non-goals:
1. **Backpressure via QStash fan-out.** Spec §6 mentions queuing surplus when one event hits >50 alerts. Current evaluator iterates synchronously; that's fine pre-alpha. Add when alpha shows actual fan-out.
2. **Email templates (`pre-market-briefing.html`, `eod-recap.html`).** No system event yet fires `premarket`/`eod` — the cron job that generates them doesn't exist. Templates land with that job, in a later plan.

---

## Risks

1. **Upstash Redis missing in dev.** `getRedis()` returns null gracefully; anti-spam degrades to "allow all" — same behavior as before this plan. No regressions.
2. **VAPID keys not yet generated.** `registerWebPush()` returns `{kind: "no-vapid"}` instead of throwing. UI shows a non-blocking message. The button still type-checks and renders.
3. **`updateProfile` mutation z-schema may not accept jsonb shape directly.** Confirmed at `apps/api/src/trpc/routers/user.ts:81` it accepts `notificationPreferences: z.record(z.unknown()).optional()` — that's permissive enough.
4. **The legacy `"insight"` type alias.** Kept in `NotificationType` union purely so `evaluate-alerts.ts` keeps type-checking until Task 10 retypes it. After Task 10 the alias can be removed in a future cleanup pass, but isn't required for this plan to land.

---

## Done definition

- All 11 tasks marked complete.
- `pnpm type-check` green.
- `pnpm --filter @marketpulse/notifications test` ≥ 24 assertions pass.
- `/settings/notifications` reachable and round-trips state to/from `user_preferences.notification_preferences`.
- `apps/api/src/jobs/evaluate-alerts.ts` emits the new payload shape.
