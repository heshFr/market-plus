# Plan 07 — Feature Flags Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Land the spec §9C kill-switch system: a `feature_flags` table, Redis-cached `getFlag()` reader, and admin tRPC procedures for listing/setting flags. This unlocks `FEATURE_FLAGS.deep_reasoner_enabled`, `notifications_enabled`, `public_track_record`, `realtime_enabled` and similar runtime toggles without redeploys.

**Architecture:** Adds a new `feature_flags` Postgres table + Drizzle schema; a thin TS module in `packages/db/src/queries/feature-flags.ts` that reads with a 30-second Redis TTL cache (Upstash REST, same pattern as `packages/notifications/src/redis.ts`); admin tRPC procedures gated on the existing role gate.

**Tech Stack:** PostgreSQL, Drizzle ORM, Upstash Redis REST, tRPC, vitest.

---

## Prelude — Migration policy

Per project memory: **no commits or live-DB mutations without explicit user OK**. This plan WRITES the migration file but does NOT apply it (`drizzle-kit migrate` is left to the user). The TS code compiles and tests pass against the in-memory fake Redis even before the migration runs.

---

## File structure

```
packages/db/src/
  schema/
    feature_flags.ts                                NEW
    index.ts                                        MOD  re-export
  migrations/
    0003_feature_flags.sql                          NEW  manual draft (drizzle-kit can regenerate)
    meta/_journal.json                              MOD  add 0003 entry
    meta/0003_snapshot.json                         NEW  blank; drizzle-kit will fill on regenerate
  queries/
    feature-flags.ts                                NEW  cached get + set
  __tests__/
    feature-flags.test.ts                           NEW
  package.json                                      MOD  add vitest + @upstash/redis devDep
  vitest.config.ts                                  NEW

apps/api/src/trpc/routers/
  flags.ts                                          NEW  list / set procedures
  router.ts                                         MOD  wire flagsRouter
```

---

## Task 1: Drizzle schema for `feature_flags`

**Files:**
- Create: `packages/db/src/schema/feature_flags.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Write the schema**

```ts
// packages/db/src/schema/feature_flags.ts
import { pgTable, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";

export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  description: text("description"),
  /** Optional config payload — used by gradual rollouts, A/B keys etc. */
  config: jsonb("config").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by"), // user id or "system"
});

export type FeatureFlagRow = typeof featureFlags.$inferSelect;
```

- [ ] **Step 2: Re-export**

In `packages/db/src/schema/index.ts`, add a new export line at the bottom:

```ts
export * from "./feature_flags";
```

- [ ] **Step 3: Type-check**

Run: `pnpm --filter @marketpulse/db type-check 2>&1 | tail -5` (db package has no `type-check` script — instead run from root with `pnpm type-check`).

```
pnpm type-check
```
Expected: all 7 turbo tasks green.

---

## Task 2: Hand-write the SQL migration

**Files:**
- Create: `packages/db/src/migrations/0003_feature_flags.sql`
- Modify: `packages/db/src/migrations/meta/_journal.json`
- Create: `packages/db/src/migrations/meta/0003_snapshot.json`

- [ ] **Step 1: Write the migration SQL**

```sql
-- packages/db/src/migrations/0003_feature_flags.sql
CREATE TABLE IF NOT EXISTS "feature_flags" (
    "key" text PRIMARY KEY NOT NULL,
    "enabled" boolean NOT NULL DEFAULT false,
    "description" text,
    "config" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    "updated_by" text
);

-- Service-owned, never user-readable directly; tRPC reads via service role.
ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "feature_flags" FORCE ROW LEVEL SECURITY;

-- Seed the kill switches from spec §9C with safe defaults.
INSERT INTO "feature_flags" ("key", "enabled", "description", "updated_by")
VALUES
  ('deep_reasoner_enabled', true,  'Spec §9C — when false, only fast classifier runs', 'system'),
  ('notifications_enabled', true,  'Spec §9C — when false, suppress push/email/telegram (in_app still writes)', 'system'),
  ('public_track_record',   false, 'Spec §9C — flip on at launch; default OFF', 'system'),
  ('realtime_enabled',      true,  'Spec §9C — when false, fall back to polled prices', 'system')
ON CONFLICT (key) DO NOTHING;
```

- [ ] **Step 2: Update `_journal.json`**

Add a new entry to the `entries` array (replace the existing array with the four-entry version below):

```json
{
  "version": "7",
  "dialect": "postgresql",
  "entries": [
    {
      "idx": 0,
      "version": "7",
      "when": 1777313163699,
      "tag": "0000_brief_white_tiger",
      "breakpoints": true
    },
    {
      "idx": 1,
      "version": "7",
      "when": 1777313518905,
      "tag": "0001_aberrant_mathemanic",
      "breakpoints": true
    },
    {
      "idx": 2,
      "version": "7",
      "when": 1777609449653,
      "tag": "0002_predict_engine_and_outcomes",
      "breakpoints": true
    },
    {
      "idx": 3,
      "version": "7",
      "when": 1779840000000,
      "tag": "0003_feature_flags",
      "breakpoints": true
    }
  ]
}
```

- [ ] **Step 3: Snapshot — leave to drizzle-kit**

The snapshot file is normally regenerated by `drizzle-kit generate` against the updated schema. Since we hand-wrote the SQL, the snapshot will diverge until the user runs `pnpm db:generate` next time. Document this in the migration comment:

Append to the top of `0003_feature_flags.sql`:

```sql
-- NOTE: this migration was hand-written. Run `pnpm db:generate` next time you
-- modify schema; that will rewrite meta/0003_snapshot.json to reflect the new
-- structure. Until then, the snapshot file may be missing — that's fine for
-- prod migrate, but `drizzle-kit generate` will refuse to add new migrations
-- until snapshot is regenerated.
```

- [ ] **Step 4: Do NOT apply the migration**

The user must explicitly run `pnpm db:migrate` against dev/prod. This plan leaves the SQL in the tree.

---

## Task 3: Bootstrap vitest in `packages/db`

**Files:**
- Modify: `packages/db/package.json`
- Create: `packages/db/vitest.config.ts`

- [ ] **Step 1: Modify `packages/db/package.json`** — add `test`, `type-check`, vitest:

```json
{
  "name": "@marketpulse/db",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts",
    "./schema": "./src/schema/index.ts",
    "./queries/*": "./src/queries/*.ts"
  },
  "scripts": {
    "generate": "drizzle-kit generate",
    "migrate": "drizzle-kit migrate",
    "push": "drizzle-kit push",
    "studio": "drizzle-kit studio",
    "type-check": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@marketpulse/shared": "workspace:*",
    "@upstash/redis": "^1.34.0",
    "drizzle-orm": "^0.39.0",
    "postgres": "^3.4.5"
  },
  "devDependencies": {
    "@types/node": "^25.6.0",
    "drizzle-kit": "^0.30.0",
    "typescript": "^5.7.0",
    "vitest": "^2.1.9"
  }
}
```

- [ ] **Step 2: Create vitest config**

```ts
// packages/db/vitest.config.ts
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
Expected: `vitest` and `@upstash/redis` resolved into `packages/db`.

---

## Task 4: Implement `getFlag` / `setFlag`

**Files:**
- Create: `packages/db/src/queries/feature-flags.ts`
- Create: `packages/db/src/__tests__/feature-flags.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/db/src/__tests__/feature-flags.test.ts
import { beforeEach, describe, expect, test } from "vitest";
import {
  _setRedisForTests,
  cacheKeyForFlag,
  __resetFlagCache,
} from "../queries/feature-flags.js";

// We test only the pure cache-key logic + cache-bust behavior here. Reading
// from Postgres requires a real connection; that's covered by an env-gated
// integration test in `packages/db/src/scripts/tests/` later.

interface FakeStore { values: Map<string, string>; }
function fakeRedis(store: FakeStore) {
  return {
    get: async (k: string) => store.values.get(k) ?? null,
    set: async (k: string, v: string) => { store.values.set(k, v); return "OK"; },
    expire: async () => 1,
    del: async (k: string) => { return store.values.delete(k) ? 1 : 0; },
  };
}

describe("cacheKeyForFlag", () => {
  test("namespaces under 'flag:'", () => {
    expect(cacheKeyForFlag("public_track_record")).toBe("flag:public_track_record");
  });
});

describe("__resetFlagCache", () => {
  let store: FakeStore;
  beforeEach(() => {
    store = { values: new Map() };
    _setRedisForTests(fakeRedis(store) as unknown as ReturnType<typeof import("../queries/feature-flags.js").getRedis>);
  });

  test("deletes the Redis cache entry for the flag", async () => {
    store.values.set("flag:my_key", JSON.stringify({ enabled: true }));
    await __resetFlagCache("my_key");
    expect(store.values.has("flag:my_key")).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `pnpm --filter @marketpulse/db test`
Expected: FAIL — `../queries/feature-flags.js` not found.

- [ ] **Step 3: Implement `packages/db/src/queries/feature-flags.ts`**

```ts
import { Redis } from "@upstash/redis";
import { sql } from "drizzle-orm";
import { db } from "../index.js";

let cached: Redis | null = null;

export function getRedis(): Redis | null {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  cached = new Redis({ url, token });
  return cached;
}

/** Test-only Redis injection. Never call from production code. */
export function _setRedisForTests(client: Redis | null): void {
  cached = client;
}

export function cacheKeyForFlag(key: string): string {
  return `flag:${key}`;
}

const TTL_SECONDS = 30;

export interface FeatureFlagValue {
  enabled: boolean;
  config: Record<string, unknown>;
}

export async function getFlag(key: string, defaultValue: boolean = false): Promise<boolean> {
  const v = await getFlagFull(key);
  return v ? v.enabled : defaultValue;
}

export async function getFlagFull(key: string): Promise<FeatureFlagValue | null> {
  const redis = getRedis();
  if (redis) {
    const cachedRaw = await redis.get(cacheKeyForFlag(key));
    if (cachedRaw) {
      try {
        return typeof cachedRaw === "string" ? (JSON.parse(cachedRaw) as FeatureFlagValue) : (cachedRaw as FeatureFlagValue);
      } catch {
        // fall through to DB
      }
    }
  }
  const rows = (await db.execute(sql`
    SELECT enabled, config FROM feature_flags WHERE key = ${key} LIMIT 1;
  `)) as unknown as Array<{ enabled: boolean; config: Record<string, unknown> }>;
  if (rows.length === 0) return null;
  const value: FeatureFlagValue = { enabled: rows[0]!.enabled, config: rows[0]!.config ?? {} };
  if (redis) {
    await redis.set(cacheKeyForFlag(key), JSON.stringify(value));
    await redis.expire(cacheKeyForFlag(key), TTL_SECONDS);
  }
  return value;
}

export async function setFlag(args: {
  key: string;
  enabled: boolean;
  config?: Record<string, unknown>;
  description?: string | null;
  updatedBy: string;
}): Promise<void> {
  await db.execute(sql`
    INSERT INTO feature_flags (key, enabled, config, description, updated_at, updated_by)
    VALUES (
      ${args.key},
      ${args.enabled},
      ${JSON.stringify(args.config ?? {})}::jsonb,
      ${args.description ?? null},
      now(),
      ${args.updatedBy}
    )
    ON CONFLICT (key) DO UPDATE SET
      enabled = EXCLUDED.enabled,
      config = EXCLUDED.config,
      description = COALESCE(EXCLUDED.description, feature_flags.description),
      updated_at = now(),
      updated_by = EXCLUDED.updated_by;
  `);
  await __resetFlagCache(args.key);
}

export async function __resetFlagCache(key: string): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  await redis.del(cacheKeyForFlag(key));
}

export async function listFlags(): Promise<
  Array<{ key: string; enabled: boolean; description: string | null; config: Record<string, unknown>; updatedAt: Date; updatedBy: string | null }>
> {
  const rows = (await db.execute(sql`
    SELECT key, enabled, description, config, updated_at, updated_by
    FROM feature_flags
    ORDER BY key ASC;
  `)) as unknown as Array<{
    key: string;
    enabled: boolean;
    description: string | null;
    config: Record<string, unknown>;
    updated_at: Date;
    updated_by: string | null;
  }>;
  return rows.map((r) => ({
    key: r.key,
    enabled: r.enabled,
    description: r.description,
    config: r.config,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  }));
}
```

- [ ] **Step 4: Run tests**

Run: `pnpm --filter @marketpulse/db test`
Expected: 2 tests pass (cacheKeyForFlag + __resetFlagCache).

---

## Task 5: tRPC admin procedures

**Files:**
- Create: `apps/api/src/trpc/routers/flags.ts`
- Modify: `apps/api/src/trpc/router.ts`

- [ ] **Step 1: Look up existing admin router gate**

Run: `head -40 apps/api/src/trpc/routers/admin.ts`
Confirm how admin-only procedures are gated (likely a hard-coded list of admin user IDs or a `users.role` column).

- [ ] **Step 2: Write `apps/api/src/trpc/routers/flags.ts`**

```ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { TRPCError } from "@trpc/server";
import { getFlag, listFlags, setFlag, getFlagFull } from "@marketpulse/db/queries/feature-flags";

function assertAdmin(userId: string): void {
  const admins = (process.env.ADMIN_USER_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!admins.includes(userId)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
  }
}

export const flagsRouter = router({
  /** Public: any logged-in user can read a flag's bool value. */
  get: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(60), default: z.boolean().default(false) }))
    .query(async ({ input }) => {
      const v = await getFlag(input.key, input.default);
      return { key: input.key, enabled: v };
    }),

  /** Public: any logged-in user can read a flag's full record (used for client gating). */
  getFull: protectedProcedure
    .input(z.object({ key: z.string().min(1).max(60) }))
    .query(async ({ input }) => {
      return (await getFlagFull(input.key)) ?? { enabled: false, config: {} };
    }),

  /** Admin-only: list all flags. */
  list: protectedProcedure.query(async ({ ctx }) => {
    assertAdmin(ctx.user.id);
    return listFlags();
  }),

  /** Admin-only: upsert a flag. */
  set: protectedProcedure
    .input(
      z.object({
        key: z.string().min(1).max(60),
        enabled: z.boolean(),
        config: z.record(z.unknown()).optional(),
        description: z.string().max(280).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      assertAdmin(ctx.user.id);
      await setFlag({
        key: input.key,
        enabled: input.enabled,
        config: input.config,
        description: input.description ?? null,
        updatedBy: ctx.user.id,
      });
      return { ok: true };
    }),
});
```

- [ ] **Step 3: Wire into `apps/api/src/trpc/router.ts`**

Find the existing `appRouter = router({ ... })` definition, add an `flags: flagsRouter,` entry, and import:

```ts
import { flagsRouter } from "./routers/flags.js";
// ...
export const appRouter = router({
  // existing entries...
  flags: flagsRouter,
});
```

- [ ] **Step 4: Type-check**

Run: `pnpm --filter @marketpulse/api type-check`
Expected: passes.

---

## Task 6: Final verification

- [ ] **Step 1: Whole-repo type-check**

Run: `pnpm type-check`
Expected: 8 packages green (db now has type-check + counts as a turbo task).

- [ ] **Step 2: All package tests**

```
pnpm --filter @marketpulse/db test
pnpm --filter @marketpulse/api test
pnpm --filter @marketpulse/notifications test
pnpm --filter @marketpulse/outcome-tracker test
pnpm --filter @marketpulse/prediction-engine test
```

Expected:
- db ≥ 2 tests pass
- api 72 tests pass
- notifications 29 tests pass
- outcome-tracker 28 tests pass
- prediction-engine 17 tests pass
- ≥ 148 total

- [ ] **Step 3: Confirm migration file presence**

```
ls packages/db/src/migrations/0003_feature_flags.sql
```
Expected: file exists. **Do not run `pnpm db:migrate`** — user applies when ready.

---

## Spec coverage map (self-review)

| Spec §9C requirement | Task |
|---|---|
| `FEATURE_FLAGS.deep_reasoner_enabled` | Task 2 seed row |
| `FEATURE_FLAGS.notifications_enabled` | Task 2 seed row |
| `FEATURE_FLAGS.public_track_record` (default OFF) | Task 2 seed row, default false |
| `FEATURE_FLAGS.realtime_enabled` | Task 2 seed row |
| Toggleable from `/admin` | Task 5 (admin tRPC; UI lands in a later plan) |
| 30-second Redis TTL cache | Task 4 |
| `feature_flags` table in Postgres | Tasks 1, 2 |

Deferred:
- `/admin/flags` web page — single tRPC consumer, lands with the broader admin UI plan.
- Audit-log entries on flag flip — easy add later via `audit_log` insert in `setFlag`.

---

## Risks

1. **Migration not yet applied.** Tests at Task 4 mock Redis and never query Postgres, so they pass without the table existing. The first call to `getFlagFull(key)` from real code will error if the table is missing — surfaced as a clear "relation does not exist" Postgres error, easy to diagnose.
2. **`drizzle-kit generate` won't auto-pick-up the hand-written migration.** Next schema change requires regenerating from scratch. Documented in the migration header comment.
3. **`ADMIN_USER_IDS` env var.** Currently unset; until set, `assertAdmin` blocks all access — appropriate fail-closed behavior.

---

## Done definition

- All 6 tasks marked complete.
- `pnpm type-check` green across all packages.
- `packages/db/src/queries/feature-flags.ts` exists and exports `getFlag`, `getFlagFull`, `setFlag`, `listFlags`.
- `flagsRouter` registered in `apps/api/src/trpc/router.ts`.
- Migration file `0003_feature_flags.sql` exists in working tree, unapplied.
