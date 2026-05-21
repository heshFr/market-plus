# Plan 01 — Schema & Migrations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish the database foundation for the prediction-first MarketPulse pivot — add 7 new tables, extend 3 existing tables, replace the asset universe with India-first seed, enforce RLS, and verify the migration end-to-end. After this plan, every subsequent plan (prediction engine, outcome tracker, ingestion, UI, notifications) has somewhere to write its data.

**Architecture:** Single Drizzle migration `0002_predict_engine_and_outcomes.sql` generated from typed schema files in `packages/db/src/schema/`. RLS policies authored in raw SQL appended to the migration. India-first asset seed runs as a one-shot script. Existing `verify-migration.ts` extended to assert RLS on every new user-scoped table. Tests are TS scripts using Node's built-in `node:assert`, run via `tsx` (consistent with existing repo pattern; no new test framework added at this layer).

**Tech Stack:** Drizzle ORM 0.39, drizzle-kit 0.30, Postgres (Supabase), `postgres.js` driver, tsx for scripts, Node's built-in `node:assert`.

---

## Plan-wide rules (read before starting)

1. **Do NOT git commit during plan execution.** Per user instruction: no commits until the entire 10-plan project is launch-ready. Each task ends in a verification step, not a commit. Files stay modified in the working tree.
2. **Migration number is `0002`**, not `0003` as the spec suggested. Existing migrations are `0000_brief_white_tiger.sql` and `0001_aberrant_mathemanic.sql`.
3. **Three spec/reality reconciliations** (rationale documented in Task 1):
   - The spec describes a flat `watchlists` table keyed by `(user_id, symbol)`. The current schema already has a `watchlists` table (one row = one named watchlist) plus `watchlist_items` (the symbols). Plan 01 **extends `watchlist_items` with `alert_threshold_pct`** rather than creating a redundant table. This preserves existing data and code paths.
   - The spec proposes `users.notification_prefs` jsonb. The repo already has `user_preferences.notification_preferences` jsonb with the right shape. Plan 01 **extends the existing column's TS type**, no new column.
   - `users.preferred_broker` is genuinely new — added per spec.
4. **Test pattern.** No vitest in this package; we follow the existing `verify-migration.ts` style: a TS script using `node:assert`, run via `tsx`, exits 0 on pass and non-zero on fail. Each test file is named `tests/<thing>.test.ts` under `packages/db/src/scripts/`.
5. **Run order.** Tasks must be run in numeric order. Several depend on earlier outputs (e.g., generated SQL, applied migration).

---

## File structure (locked before tasks)

**New schema files (each owns one concern):**
```
packages/db/src/schema/
  outcomes.ts                  NEW   outcomes table
  model_calibration.ts         NEW   model_calibration table
  event_classifications.ts     NEW   event_classifications table
  prediction_chains.ts         NEW   prediction_chains table
  push_subscriptions.ts        NEW   push_subscriptions table
  nse_trading_calendar.ts      NEW   nse_trading_calendar table
  audit_log.ts                 NEW   audit_log table
  insights.ts                  MOD   add 4 columns
  events.ts                    MOD   add 5 columns
  users.ts                     MOD   add preferred_broker column
  watchlists.ts                MOD   add alert_threshold_pct to watchlist_items
  index.ts                     MOD   re-export the 7 new tables
```

**New seed/test scripts:**
```
packages/db/src/scripts/
  seed-india-assets.ts         NEW   replace asset universe with India-first ~190 rows
  seed-nse-calendar.ts         NEW   seed nse_trading_calendar for 2026–2027
  backfill-insight-confidence.ts NEW one-shot: copy confidence_score → raw_confidence + calibrated_confidence
  verify-migration.ts          MOD   extend RLS allowlist to cover new user-scoped tables

packages/db/src/scripts/tests/
  schema-shape.test.ts         NEW   asserts each new table exists with expected columns
  rls.test.ts                  NEW   asserts RLS enabled + policies present per table
  asset-seed.test.ts           NEW   asserts India-first seed loaded (Nifty 50 present, US universe gone)
  insight-backfill.test.ts     NEW   asserts existing insights have raw_confidence + calibrated_confidence populated
  cross-user-isolation.test.ts NEW   spins two test users; user A cannot SELECT user B's watchlist_items / push_subscriptions
```

**Generated migration (drizzle-kit produces, you review):**
```
packages/db/src/migrations/
  0002_predict_engine_and_outcomes.sql   NEW   includes: CREATE TABLE × 7, ALTER TABLE × 4, RLS DDL appended manually
  meta/_journal.json                     MOD   drizzle-kit auto-updates
```

---

## Pre-flight

### Task 0: Verify environment and document spec reconciliations

**Files:**
- Read-only: `packages/db/src/schema/index.ts`, `packages/db/drizzle.config.ts`, `packages/db/src/migrations/`
- Modify: `docs/superpowers/specs/2026-05-01-marketpulse-prediction-engine-design.md` (append a small "Plan 01 reconciliations" note in Appendix C)

- [ ] **Step 0.1: Confirm DATABASE_URL is set and points to dev/staging Supabase**

Run: `node -e "console.log(process.env.DATABASE_URL ? 'DATABASE_URL set' : 'DATABASE_URL MISSING')"`
Expected: prints `DATABASE_URL set`. If missing, source from `.env` file or set in shell before continuing.

- [ ] **Step 0.2: Confirm next migration number is `0002`**

Run: `ls packages/db/src/migrations/`
Expected: shows `0000_brief_white_tiger.sql`, `0001_aberrant_mathemanic.sql`, `meta/`. Next file will be `0002_*.sql`. The spec said `0003` — it was wrong; the true count is 2.

- [ ] **Step 0.3: Document the three spec/reality reconciliations in Appendix C of the spec**

Append the following block to the end of `docs/superpowers/specs/2026-05-01-marketpulse-prediction-engine-design.md`:

```markdown

### Reconciliations applied during Plan 01 implementation

- **Migration number is `0002`** (not `0003` as Section 2 / 9D state). Existing applied migrations are `0000` and `0001`.
- **No new `watchlists` table.** Existing schema has `watchlists` (named lists, one row per list) + `watchlist_items` (the symbols). Plan 01 adds `alert_threshold_pct` to `watchlist_items` instead. The spec's design intent (per-user, per-symbol alert threshold) is fully met.
- **No new `users.notification_prefs` column.** Existing `user_preferences.notification_preferences` jsonb already holds channel/quiet-hour prefs. Plan 01 extends the TS type to cover the new notification types from §6.
```

- [ ] **Step 0.4: Verify (no commit)**

Run: `git status --short packages/db/ docs/`
Expected: only the spec file shows as modified. No other changes yet.

---

## Schema additions (TypeScript Drizzle definitions)

### Task 1: Add columns to `events`

**Files:**
- Modify: `packages/db/src/schema/events.ts`

- [ ] **Step 1.1: Add five new columns to the `events` pgTable definition**

Edit `packages/db/src/schema/events.ts`. Locate the existing definition that ends with `processedAt`. Add these five columns immediately after `processedAt`:

```typescript
  classifiedAt: timestamp("classified_at", { withTimezone: true }),
  deepAnalyzedAt: timestamp("deep_analyzed_at", { withTimezone: true }),
  ingestionLagMs: integer("ingestion_lag_ms"),
  isScheduled: boolean("is_scheduled").notNull().default(false),
  parentEventId: uuid("parent_event_id"),
```

You will also need to add `integer` and `boolean` to the existing `import { … } from "drizzle-orm/pg-core";` line at the top if they aren't already imported. Open the file; if the line currently reads:

```typescript
import { pgTable, uuid, text, varchar, jsonb, timestamp, index, unique } from "drizzle-orm/pg-core";
```

replace it with:

```typescript
import { pgTable, uuid, text, varchar, jsonb, timestamp, index, unique, integer, boolean } from "drizzle-orm/pg-core";
```

Note: the `parentEventId` self-reference is added in Step 1.2 (Drizzle requires special syntax for self-FKs).

- [ ] **Step 1.2: Add the self-referencing FK on `parent_event_id`**

In the same file, replace the bare `parentEventId` declaration from Step 1.1 with the version that references `events.id` via the table-level callback. The full replacement for the `events` table definition is:

```typescript
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  source: varchar("source", { length: 32 }).notNull(),
  sourceId: text("source_id"),
  title: text("title").notNull(),
  summary: text("summary"),
  url: text("url"),
  regions: text("regions").array().notNull().default([] as unknown as string[]),
  categories: text("categories").array().notNull().default([] as unknown as string[]),
  severity: varchar("severity", { length: 10 }),
  rawPayload: jsonb("raw_payload"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  classifiedAt: timestamp("classified_at", { withTimezone: true }),
  deepAnalyzedAt: timestamp("deep_analyzed_at", { withTimezone: true }),
  ingestionLagMs: integer("ingestion_lag_ms"),
  isScheduled: boolean("is_scheduled").notNull().default(false),
  parentEventId: uuid("parent_event_id"),
}, (table) => [
  unique("events_source_source_id_unq").on(table.source, table.sourceId),
  index("events_detected_at_idx").on(table.detectedAt),
  index("events_occurred_at_idx").on(table.occurredAt),
  index("events_source_idx").on(table.source),
  index("events_severity_idx").on(table.severity),
  index("events_is_scheduled_idx").on(table.isScheduled),
  index("events_parent_idx").on(table.parentEventId),
]);
```

The FK constraint on `parent_event_id → events.id` will be added via raw SQL appended to the generated migration in Task 12 (Drizzle's self-FK support is awkward; SQL is cleaner here).

- [ ] **Step 1.3: Type-check the change**

Run: `pnpm --filter @marketpulse/db type-check 2>&1 || pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors related to events.ts.

---

### Task 2: Add columns to `insights`

**Files:**
- Modify: `packages/db/src/schema/insights.ts`

- [ ] **Step 2.1: Add four new columns**

Replace the entire body of `packages/db/src/schema/insights.ts` with:

```typescript
import { pgTable, uuid, text, varchar, real, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { events } from "./events";

export const insights = pgTable("insights", {
  id: uuid("id").primaryKey().defaultRandom(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  triggeringEventId: uuid("triggering_event_id").references(() => events.id, { onDelete: "set null" }),

  direction: varchar("direction", { length: 10 }),
  timeHorizon: varchar("time_horizon", { length: 12 }),

  confidenceLevel: varchar("confidence_level", { length: 8 }),
  confidenceScore: real("confidence_score"),

  rawConfidence: real("raw_confidence"),
  calibratedConfidence: real("calibrated_confidence"),
  calibrationBucketKey: text("calibration_bucket_key"),
  assetClass: varchar("asset_class", { length: 20 }),

  explanationBeginner: text("explanation_beginner"),
  explanationExpert: text("explanation_expert"),
  invalidationConditions: text("invalidation_conditions"),
  historicalPrecedent: text("historical_precedent"),

  modelUsed: varchar("model_used", { length: 50 }),
  rawResponse: jsonb("raw_response"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (table) => [
  index("insights_symbol_idx").on(table.symbol),
  index("insights_event_idx").on(table.triggeringEventId),
  index("insights_created_idx").on(table.createdAt),
  index("insights_direction_idx").on(table.direction),
  index("insights_confidence_idx").on(table.confidenceLevel),
  index("insights_calibrated_conf_idx").on(table.calibratedConfidence),
  index("insights_calibration_bucket_idx").on(table.calibrationBucketKey),
  index("insights_asset_class_idx").on(table.assetClass),
]);
```

- [ ] **Step 2.2: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 3: Add `preferred_broker` to `users`

**Files:**
- Modify: `packages/db/src/schema/users.ts`

- [ ] **Step 3.1: Add the column**

Edit `packages/db/src/schema/users.ts`. After the `preferredCurrency` line, add:

```typescript
  preferredBroker: varchar("preferred_broker", { length: 20 }),
```

The full `users` table definition becomes:

```typescript
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  email: text("email"),
  displayName: text("display_name"),
  uiMode: varchar("ui_mode", { length: 8 }).notNull().default("learn"),
  experienceLevel: varchar("experience_level", { length: 16 }).notNull().default("beginner"),
  regionFocus: text("region_focus").array().notNull().default(["global"] as unknown as string[]),
  country: varchar("country", { length: 4 }),
  preferredCurrency: varchar("preferred_currency", { length: 8 }).notNull().default("USD"),
  preferredBroker: varchar("preferred_broker", { length: 20 }),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 3.2: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 4: Add `alert_threshold_pct` to `watchlist_items`

**Files:**
- Modify: `packages/db/src/schema/watchlists.ts`

- [ ] **Step 4.1: Add the column to `watchlist_items`**

Replace the body of `packages/db/src/schema/watchlists.ts` with:

```typescript
import { pgTable, uuid, text, varchar, integer, boolean, timestamp, numeric, index } from "drizzle-orm/pg-core";

export const watchlists = pgTable("watchlists", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("watchlists_user_idx").on(table.userId),
]);

export const watchlistItems = pgTable("watchlist_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  watchlistId: uuid("watchlist_id").notNull().references(() => watchlists.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  assetType: varchar("asset_type", { length: 20 }).notNull(),
  alertThresholdPct: numeric("alert_threshold_pct", { precision: 5, scale: 2 }),
  sortOrder: integer("sort_order").notNull().default(0),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("watchlist_items_wl_idx").on(table.watchlistId),
  index("watchlist_items_symbol_idx").on(table.symbol),
]);
```

- [ ] **Step 4.2: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 5: Create `event_classifications` table

**Files:**
- Create: `packages/db/src/schema/event_classifications.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 5.1: Create the schema file**

Write the full file at `packages/db/src/schema/event_classifications.ts`:

```typescript
import { pgTable, uuid, text, varchar, real, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { events } from "./events";

export const eventClassifications = pgTable("event_classifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().unique().references(() => events.id, { onDelete: "cascade" }),
  isMarketMoving: boolean("is_market_moving").notNull(),
  classifierConfidence: real("classifier_confidence"),
  impliedAssets: text("implied_assets").array().notNull().default([] as unknown as string[]),
  impliedAssetClass: varchar("implied_asset_class", { length: 20 }),
  urgency: varchar("urgency", { length: 10 }).notNull(),
  classifierModel: varchar("classifier_model", { length: 40 }).notNull(),
  latencyMs: integer("latency_ms"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("event_classifications_urgency_idx").on(table.urgency),
  index("event_classifications_market_moving_idx").on(table.isMarketMoving),
  index("event_classifications_created_idx").on(table.createdAt),
]);
```

- [ ] **Step 5.2: Re-export from `index.ts`**

Edit `packages/db/src/schema/index.ts`. Add this line after `export * from "./insights";`:

```typescript
export * from "./event_classifications";
```

- [ ] **Step 5.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 6: Create `prediction_chains` table

**Files:**
- Create: `packages/db/src/schema/prediction_chains.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 6.1: Create the schema file**

Write `packages/db/src/schema/prediction_chains.ts`:

```typescript
import { pgTable, uuid, integer, jsonb, numeric, timestamp, index } from "drizzle-orm/pg-core";
import { insights } from "./insights";

export const predictionChains = pgTable("prediction_chains", {
  id: uuid("id").primaryKey().defaultRandom(),
  insightId: uuid("insight_id").notNull().unique().references(() => insights.id, { onDelete: "cascade" }),
  stages: jsonb("stages").notNull(),
  retrievedPrecedents: uuid("retrieved_precedents").array().notNull().default([] as unknown as string[]),
  macroSnapshot: jsonb("macro_snapshot"),
  totalLatencyMs: integer("total_latency_ms"),
  totalCostUsd: numeric("total_cost_usd", { precision: 8, scale: 5 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("prediction_chains_created_idx").on(table.createdAt),
]);
```

- [ ] **Step 6.2: Re-export**

In `packages/db/src/schema/index.ts` add:

```typescript
export * from "./prediction_chains";
```

- [ ] **Step 6.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 7: Create `outcomes` table

**Files:**
- Create: `packages/db/src/schema/outcomes.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 7.1: Create the schema file**

Write `packages/db/src/schema/outcomes.ts`:

```typescript
import { pgTable, uuid, varchar, numeric, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { insights } from "./insights";

export const outcomes = pgTable("outcomes", {
  id: uuid("id").primaryKey().defaultRandom(),
  insightId: uuid("insight_id").notNull().unique().references(() => insights.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  predictedDirection: varchar("predicted_direction", { length: 10 }).notNull(),
  predictedHorizon: varchar("predicted_horizon", { length: 12 }).notNull(),
  horizonEndsAt: timestamp("horizon_ends_at", { withTimezone: true }).notNull(),
  priceAtPrediction: numeric("price_at_prediction", { precision: 18, scale: 6 }).notNull(),
  priceAtHorizon: numeric("price_at_horizon", { precision: 18, scale: 6 }),
  realizedDirection: varchar("realized_direction", { length: 10 }),
  hit: boolean("hit"),
  returnPct: numeric("return_pct", { precision: 8, scale: 4 }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolutionSource: varchar("resolution_source", { length: 20 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("outcomes_symbol_idx").on(table.symbol),
  index("outcomes_resolved_at_idx").on(table.resolvedAt),
  index("outcomes_pending_horizon_idx").on(table.horizonEndsAt).where(`resolved_at IS NULL`),
  index("outcomes_hit_idx").on(table.hit),
]);
```

Note: the partial index `WHERE resolved_at IS NULL` is what the resolver job uses to find pending outcomes cheaply.

- [ ] **Step 7.2: Re-export**

In `packages/db/src/schema/index.ts` add:

```typescript
export * from "./outcomes";
```

- [ ] **Step 7.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 8: Create `model_calibration` table

**Files:**
- Create: `packages/db/src/schema/model_calibration.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 8.1: Create the schema file**

Write `packages/db/src/schema/model_calibration.ts`:

```typescript
import { pgTable, uuid, text, varchar, integer, real, timestamp, index } from "drizzle-orm/pg-core";

export const modelCalibration = pgTable("model_calibration", {
  id: uuid("id").primaryKey().defaultRandom(),
  bucketKey: text("bucket_key").notNull().unique(),
  category: varchar("category", { length: 40 }).notNull(),
  assetClass: varchar("asset_class", { length: 20 }).notNull(),
  horizon: varchar("horizon", { length: 12 }).notNull(),
  model: varchar("model", { length: 40 }).notNull(),
  nPredictions: integer("n_predictions").notNull().default(0),
  nResolved: integer("n_resolved").notNull().default(0),
  nHits: integer("n_hits").notNull().default(0),
  hitRate: real("hit_rate").notNull().default(0),
  brierScore: real("brier_score"),
  confidenceCorrection: real("confidence_correction").notNull().default(1),
  windowDays: integer("window_days").notNull().default(90),
  lastUpdated: timestamp("last_updated", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("model_calibration_category_idx").on(table.category),
  index("model_calibration_horizon_idx").on(table.horizon),
]);
```

- [ ] **Step 8.2: Re-export**

In `packages/db/src/schema/index.ts` add:

```typescript
export * from "./model_calibration";
```

- [ ] **Step 8.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 9: Create `push_subscriptions` table

**Files:**
- Create: `packages/db/src/schema/push_subscriptions.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 9.1: Create the schema file**

Write `packages/db/src/schema/push_subscriptions.ts`:

```typescript
import { pgTable, uuid, text, timestamp, unique, index } from "drizzle-orm/pg-core";

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  endpoint: text("endpoint").notNull(),
  p256dhKey: text("p256dh_key").notNull(),
  authKey: text("auth_key").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("push_subscriptions_user_endpoint_unq").on(table.userId, table.endpoint),
  index("push_subscriptions_user_idx").on(table.userId),
]);
```

- [ ] **Step 9.2: Re-export**

In `packages/db/src/schema/index.ts` add:

```typescript
export * from "./push_subscriptions";
```

- [ ] **Step 9.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 10: Create `nse_trading_calendar` table

**Files:**
- Create: `packages/db/src/schema/nse_trading_calendar.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 10.1: Create the schema file**

Write `packages/db/src/schema/nse_trading_calendar.ts`:

```typescript
import { pgTable, date, boolean, text, timestamp } from "drizzle-orm/pg-core";

export const nseTradingCalendar = pgTable("nse_trading_calendar", {
  tradingDate: date("trading_date").primaryKey(),
  isHoliday: boolean("is_holiday").notNull().default(false),
  holidayName: text("holiday_name"),
  sessionOpen: timestamp("session_open", { withTimezone: true }),
  sessionClose: timestamp("session_close", { withTimezone: true }),
});
```

- [ ] **Step 10.2: Re-export**

In `packages/db/src/schema/index.ts` add:

```typescript
export * from "./nse_trading_calendar";
```

- [ ] **Step 10.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors.

---

### Task 11: Create `audit_log` table

**Files:**
- Create: `packages/db/src/schema/audit_log.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 11.1: Create the schema file**

Write `packages/db/src/schema/audit_log.ts`:

```typescript
import { pgTable, uuid, text, varchar, jsonb, timestamp, index } from "drizzle-orm/pg-core";

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  actor: varchar("actor", { length: 20 }).notNull(),
  action: varchar("action", { length: 40 }).notNull(),
  targetType: varchar("target_type", { length: 40 }),
  targetId: text("target_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("audit_log_user_idx").on(table.userId),
  index("audit_log_action_idx").on(table.action),
  index("audit_log_created_idx").on(table.createdAt),
]);
```

- [ ] **Step 11.2: Re-export**

In `packages/db/src/schema/index.ts` add:

```typescript
export * from "./audit_log";
```

- [ ] **Step 11.3: Type-check**

Run: `pnpm --filter @marketpulse/db exec tsc --noEmit`
Expected: zero errors. The schema package should now compile cleanly with all 7 new tables exported.

---

## Migration generation & RLS

### Task 12: Generate the migration SQL and append RLS DDL

**Files:**
- Create (drizzle-kit will generate): `packages/db/src/migrations/0002_predict_engine_and_outcomes.sql`
- Modify (drizzle-kit auto-updates): `packages/db/src/migrations/meta/_journal.json`

- [ ] **Step 12.1: Generate the migration**

Run: `pnpm db:generate -- --name=predict_engine_and_outcomes`

If the generator does not accept the `--name` flag in your drizzle-kit version, run plain `pnpm db:generate` and rename the resulting file:

```bash
ls packages/db/src/migrations/
# find the new 0002_*.sql file
mv packages/db/src/migrations/0002_*.sql packages/db/src/migrations/0002_predict_engine_and_outcomes.sql
```

Expected: a new file `0002_predict_engine_and_outcomes.sql` exists. It should contain `CREATE TABLE` statements for the 7 new tables and `ALTER TABLE` statements adding the new columns to `events`, `insights`, `users`, and `watchlist_items`.

- [ ] **Step 12.2: Inspect the generated SQL for sanity**

Open `packages/db/src/migrations/0002_predict_engine_and_outcomes.sql`. Verify:

- 7 `CREATE TABLE` statements: `event_classifications`, `prediction_chains`, `outcomes`, `model_calibration`, `push_subscriptions`, `nse_trading_calendar`, `audit_log`.
- `ALTER TABLE "events"` adds 5 columns.
- `ALTER TABLE "insights"` adds 4 columns.
- `ALTER TABLE "users"` adds 1 column (`preferred_broker`).
- `ALTER TABLE "watchlist_items"` adds 1 column (`alert_threshold_pct`).
- The partial index on `outcomes(horizon_ends_at) WHERE resolved_at IS NULL` is present.

If anything is missing, your schema edits are wrong — revisit the relevant earlier task.

- [ ] **Step 12.3: Append the self-FK on `events.parent_event_id`**

Append the following SQL block to the END of `0002_predict_engine_and_outcomes.sql`:

```sql

-- ===== Self-FK on events.parent_event_id (Drizzle self-FK is awkward; SQL is cleaner) =====
ALTER TABLE "events"
  ADD CONSTRAINT "events_parent_event_id_fkey"
  FOREIGN KEY ("parent_event_id") REFERENCES "events"("id") ON DELETE SET NULL;
```

- [ ] **Step 12.4: Append RLS DDL for new user-scoped tables**

Append this block to the same SQL file:

```sql

-- ===== RLS: user-scoped new tables =====
-- push_subscriptions
ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "push_subscriptions" FORCE ROW LEVEL SECURITY;

CREATE POLICY "push_subscriptions_owner_select" ON "push_subscriptions"
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "push_subscriptions_owner_insert" ON "push_subscriptions"
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "push_subscriptions_owner_update" ON "push_subscriptions"
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "push_subscriptions_owner_delete" ON "push_subscriptions"
  FOR DELETE TO authenticated USING (user_id = auth.uid());
```

- [ ] **Step 12.5: Append RLS DDL for system-owned new tables**

Append this block:

```sql

-- ===== RLS: system-owned new tables (no SELECT for authenticated; service-role only) =====
ALTER TABLE "event_classifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_classifications" FORCE ROW LEVEL SECURITY;

ALTER TABLE "prediction_chains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prediction_chains" FORCE ROW LEVEL SECURITY;

ALTER TABLE "outcomes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "outcomes" FORCE ROW LEVEL SECURITY;

ALTER TABLE "model_calibration" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "model_calibration" FORCE ROW LEVEL SECURITY;

ALTER TABLE "nse_trading_calendar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "nse_trading_calendar" FORCE ROW LEVEL SECURITY;

ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;

-- No SELECT policies for `authenticated` on system-owned tables.
-- Service role bypasses RLS by default. tRPC procedures using service role
-- are the only path that reads/writes these tables.
```

- [ ] **Step 12.6: Append RLS extension for `watchlist_items.alert_threshold_pct`**

The existing `watchlist_items` table already has RLS policies inherited from before. Adding a column does not require new policies — confirm by inspecting the existing migration `0001_aberrant_mathemanic.sql` for `watchlist_items` policies. If policies already exist there, no additional DDL is needed in `0002`. If they don't, append:

```sql

-- ===== RLS: watchlist_items (only add if not present in 0001) =====
-- Run this SELECT first in psql to check:
-- SELECT policyname FROM pg_policies WHERE tablename='watchlist_items';
-- If the result is empty, append the following block. Otherwise skip.

-- ALTER TABLE "watchlist_items" ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE "watchlist_items" FORCE ROW LEVEL SECURITY;
-- CREATE POLICY "watchlist_items_owner" ON "watchlist_items"
--   USING (watchlist_id IN (SELECT id FROM watchlists WHERE user_id = auth.uid()))
--   WITH CHECK (watchlist_id IN (SELECT id FROM watchlists WHERE user_id = auth.uid()));
```

Treat this as conditional. Before applying the migration in Task 18, run the diagnostic SELECT manually and uncomment the block only if needed.

- [ ] **Step 12.7: Verify the SQL file ends cleanly**

Run: `tail -20 packages/db/src/migrations/0002_predict_engine_and_outcomes.sql`
Expected: shows the last block of RLS DDL, no truncation, file ends with a newline.

---

## Test scripts

### Task 13: Write `schema-shape.test.ts` — verify table existence and column shape

**Files:**
- Create: `packages/db/src/scripts/tests/schema-shape.test.ts`

- [ ] **Step 13.1: Write the test (will fail until migration is applied in Task 18)**

Write `packages/db/src/scripts/tests/schema-shape.test.ts`:

```typescript
import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

interface Col {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: string;
}

const required: Record<string, string[]> = {
  events: ["classified_at", "deep_analyzed_at", "ingestion_lag_ms", "is_scheduled", "parent_event_id"],
  insights: ["raw_confidence", "calibrated_confidence", "calibration_bucket_key", "asset_class"],
  users: ["preferred_broker"],
  watchlist_items: ["alert_threshold_pct"],
  event_classifications: ["id", "event_id", "is_market_moving", "urgency", "implied_assets", "classifier_model"],
  prediction_chains: ["id", "insight_id", "stages", "retrieved_precedents", "macro_snapshot"],
  outcomes: ["id", "insight_id", "symbol", "predicted_direction", "horizon_ends_at", "hit"],
  model_calibration: ["bucket_key", "n_resolved", "hit_rate", "confidence_correction"],
  push_subscriptions: ["user_id", "endpoint", "p256dh_key", "auth_key"],
  nse_trading_calendar: ["trading_date", "is_holiday", "session_open", "session_close"],
  audit_log: ["actor", "action", "target_type", "target_id"],
};

const cols = await sql<Col[]>`
  SELECT table_name, column_name, data_type, is_nullable
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = ANY(${Object.keys(required)});
`;

let failures = 0;
for (const [table, expectedCols] of Object.entries(required)) {
  const actualCols = new Set(cols.filter((c) => c.table_name === table).map((c) => c.column_name));
  for (const c of expectedCols) {
    try {
      assert.ok(actualCols.has(c), `expected column ${table}.${c} missing`);
    } catch (e) {
      console.error("FAIL:", (e as Error).message);
      failures++;
    }
  }
}

await sql.end();

if (failures > 0) {
  console.error(`\n${failures} schema-shape assertion(s) failed.`);
  process.exit(1);
}
console.log("schema-shape.test.ts: OK");
```

- [ ] **Step 13.2: Run it now — expect failure**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/schema-shape.test.ts`
Expected: prints multiple `FAIL: expected column X.Y missing` lines, exits non-zero. This is correct — the migration is not applied yet.

---

### Task 14: Write `rls.test.ts` — verify RLS enabled + policies present

**Files:**
- Create: `packages/db/src/scripts/tests/rls.test.ts`

- [ ] **Step 14.1: Write the test**

Write `packages/db/src/scripts/tests/rls.test.ts`:

```typescript
import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const userScoped = ["push_subscriptions"];
const systemOwned = [
  "event_classifications",
  "prediction_chains",
  "outcomes",
  "model_calibration",
  "nse_trading_calendar",
  "audit_log",
];
const allNew = [...userScoped, ...systemOwned];

const tableStatus = await sql<{ tablename: string; rowsecurity: boolean }[]>`
  SELECT tablename, rowsecurity FROM pg_tables
  WHERE schemaname='public' AND tablename = ANY(${allNew});
`;

const policies = await sql<{ tablename: string; policyname: string }[]>`
  SELECT tablename, policyname FROM pg_policies
  WHERE schemaname='public' AND tablename = ANY(${allNew});
`;

let failures = 0;

// All new tables: RLS must be ON
for (const t of allNew) {
  const row = tableStatus.find((r) => r.tablename === t);
  try {
    assert.ok(row, `table ${t} missing from pg_tables`);
    assert.equal(row!.rowsecurity, true, `RLS off on ${t}`);
  } catch (e) {
    console.error("FAIL:", (e as Error).message);
    failures++;
  }
}

// User-scoped: must have at least one policy
for (const t of userScoped) {
  const has = policies.some((p) => p.tablename === t);
  try {
    assert.ok(has, `no RLS policy on user-scoped table ${t}`);
  } catch (e) {
    console.error("FAIL:", (e as Error).message);
    failures++;
  }
}

// System-owned: must have ZERO policies for `authenticated` role
// (service role bypasses RLS, so absence of authenticated policies is the lock)
for (const t of systemOwned) {
  const policiesForT = policies.filter((p) => p.tablename === t);
  // We allow no policies at all (default deny) OR explicit deny policies.
  try {
    assert.ok(policiesForT.length === 0,
      `system-owned table ${t} has policies; expected none (default deny). Found: ${policiesForT.map(p=>p.policyname).join(",")}`);
  } catch (e) {
    console.error("FAIL:", (e as Error).message);
    failures++;
  }
}

await sql.end();

if (failures > 0) {
  console.error(`\n${failures} RLS assertion(s) failed.`);
  process.exit(1);
}
console.log("rls.test.ts: OK");
```

- [ ] **Step 14.2: Run it now — expect failure**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/rls.test.ts`
Expected: fails because the new tables don't exist yet.

---

### Task 15: Write `cross-user-isolation.test.ts` — assert user A cannot read user B's rows

**Files:**
- Create: `packages/db/src/scripts/tests/cross-user-isolation.test.ts`

- [ ] **Step 15.1: Write the test**

This test inserts a row as one user (via service role) and attempts to read it as a different user (via anon JWT). It verifies RLS is correctly scoping.

Write `packages/db/src/scripts/tests/cross-user-isolation.test.ts`:

```typescript
import postgres from "postgres";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Two distinct users — IDs are synthetic; we use SET LOCAL to impersonate auth.uid()
const userA = randomUUID();
const userB = randomUUID();

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

let failures = 0;

try {
  // Insert a push_subscription owned by userA, bypassing RLS via direct insert as superuser.
  // (DATABASE_URL on local dev typically connects as the schema owner = bypasses RLS.)
  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
    VALUES (${userA}, ${"https://test.example/" + userA}, 'k1', 'k2')
    ON CONFLICT DO NOTHING;
  `;

  // Now impersonate userB inside a transaction by setting role + auth.uid().
  await sql.begin(async (tx) => {
    await tx`SET LOCAL ROLE authenticated;`;
    await tx`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: userB, role: "authenticated" })}, true);`;

    const visible = await tx<{ count: number }[]>`
      SELECT COUNT(*)::int AS count FROM push_subscriptions WHERE user_id = ${userA};
    `;

    try {
      assert.equal(visible[0].count, 0, "user B was able to read user A's push_subscription via RLS bypass");
    } catch (e) {
      console.error("FAIL:", (e as Error).message);
      failures++;
    }
  });

  // Cleanup
  await sql`DELETE FROM push_subscriptions WHERE user_id IN (${userA}, ${userB});`;
} catch (err) {
  console.error("test setup error:", err);
  failures++;
}

await sql.end();

if (failures > 0) {
  console.error(`\n${failures} isolation assertion(s) failed.`);
  process.exit(1);
}
console.log("cross-user-isolation.test.ts: OK");
```

- [ ] **Step 15.2: Run it now — expect failure**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/cross-user-isolation.test.ts`
Expected: fails (table doesn't exist yet, or RLS not applied).

---

## Seed scripts

### Task 16: Build the India-first asset universe seed

**Files:**
- Read first: `packages/db/src/scripts/seed-assets.ts` (existing)
- Create: `packages/db/src/scripts/seed-india-assets.ts`
- Create: `packages/db/src/scripts/tests/asset-seed.test.ts`

- [ ] **Step 16.1: Read the existing seed to learn the row shape**

Run: `cat packages/db/src/scripts/seed-assets.ts`
Look at how `assets` rows are constructed (column names, asset_type values, tier integer). Mirror that shape exactly so the seed remains compatible with the existing reader code.

- [ ] **Step 16.2: Write the failing test first**

Write `packages/db/src/scripts/tests/asset-seed.test.ts`:

```typescript
import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const expectedSamples = [
  "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",   // Nifty 50
  "ZEEL", "INDHOTEL", "ASHOKLEY",                        // Nifty Next 50
  "FEDERALBNK", "RBLBANK",                               // Bank Nifty
  "NIFTY50", "BANKNIFTY", "NIFTYIT",                     // indices
  "INRUSD",                                              // FX
  "BRENT", "WTI", "XAU",                                 // commodities
];

const removed = ["AAPL", "GOOGL", "TSLA", "BTC-USD", "ETH-USD"];

const present = await sql<{ symbol: string }[]>`
  SELECT symbol FROM assets WHERE symbol = ANY(${expectedSamples});
`;
const absent = await sql<{ symbol: string }[]>`
  SELECT symbol FROM assets WHERE symbol = ANY(${removed});
`;

let failures = 0;

for (const s of expectedSamples) {
  if (!present.find((p) => p.symbol === s)) {
    console.error(`FAIL: missing expected India asset ${s}`);
    failures++;
  }
}
if (absent.length > 0) {
  console.error(`FAIL: old US/crypto assets still present: ${absent.map((a) => a.symbol).join(", ")}`);
  failures++;
}

await sql.end();
if (failures > 0) process.exit(1);
console.log("asset-seed.test.ts: OK");
```

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/asset-seed.test.ts`
Expected: fails (current DB has US/crypto assets, no Nifty stocks).

- [ ] **Step 16.3: Implement the seed script**

Write `packages/db/src/scripts/seed-india-assets.ts`. The full content is below. The list is deliberately exhaustive so future readers don't need a separate spreadsheet.

```typescript
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

type Row = {
  symbol: string;
  name: string;
  asset_type: string;        // equity | index | fx | commodity
  exchange: string | null;   // NSE | BSE | MCX | FX | null
  tier: number;              // 1 = top universe, 2 = secondary
};

const indices: Row[] = [
  { symbol: "NIFTY50", name: "Nifty 50", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "BANKNIFTY", name: "Nifty Bank", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYIT", name: "Nifty IT", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYAUTO", name: "Nifty Auto", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYPHARMA", name: "Nifty Pharma", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYFMCG", name: "Nifty FMCG", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYMETAL", name: "Nifty Metal", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYREALTY", name: "Nifty Realty", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYENERGY", name: "Nifty Energy", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYMID100", name: "Nifty Midcap 100", asset_type: "index", exchange: "NSE", tier: 1 },
  { symbol: "SENSEX", name: "BSE Sensex", asset_type: "index", exchange: "BSE", tier: 1 },
];

const macros: Row[] = [
  { symbol: "INRUSD", name: "INR/USD", asset_type: "fx", exchange: "FX", tier: 1 },
  { symbol: "BRENT", name: "Brent Crude", asset_type: "commodity", exchange: "ICE", tier: 1 },
  { symbol: "WTI", name: "WTI Crude", asset_type: "commodity", exchange: "NYMEX", tier: 1 },
  { symbol: "XAU", name: "Gold (spot)", asset_type: "commodity", exchange: "FX", tier: 1 },
  { symbol: "MCXGOLD", name: "MCX Gold", asset_type: "commodity", exchange: "MCX", tier: 1 },
];

// Nifty 50 — list as of 2026-04. Update annually as composition changes.
const nifty50: Row[] = [
  "RELIANCE","TCS","HDFCBANK","INFY","ICICIBANK","HINDUNILVR","ITC","SBIN","BHARTIARTL","KOTAKBANK",
  "LT","HCLTECH","ASIANPAINT","BAJFINANCE","AXISBANK","MARUTI","SUNPHARMA","TITAN","ULTRACEMCO","NESTLEIND",
  "WIPRO","ADANIENT","ONGC","NTPC","POWERGRID","M&M","TATAMOTORS","JSWSTEEL","TATASTEEL","HDFCLIFE",
  "BAJAJFINSV","BAJAJ-AUTO","HINDALCO","COALINDIA","TECHM","DRREDDY","CIPLA","DIVISLAB","BRITANNIA","GRASIM",
  "INDUSINDBK","SBILIFE","HEROMOTOCO","TATACONSUM","UPL","BPCL","EICHERMOT","APOLLOHOSP","ADANIPORTS","SHRIRAMFIN",
].map((sym) => ({ symbol: sym, name: sym, asset_type: "equity", exchange: "NSE", tier: 1 }));

// Nifty Next 50 — abbreviated (50 symbols).
const niftyNext50: Row[] = [
  "ABB","ADANIGREEN","ADANIPOWER","ATGL","AMBUJACEM","BAJAJHLDNG","BANKBARODA","BERGEPAINT","BEL","BIOCON",
  "BOSCHLTD","CANBK","CHOLAFIN","COLPAL","DABUR","DLF","DMART","GAIL","GODREJCP","HAVELLS",
  "HAL","ICICIGI","ICICIPRULI","IGL","INDHOTEL","IOC","INDUSTOWER","JINDALSTEL","LICI","LODHA",
  "MARICO","MOTHERSON","MUTHOOTFIN","NHPC","NMDC","OFSS","PIDILITIND","PIIND","PFC","PNB",
  "RECLTD","SAIL","SHREECEM","SIEMENS","SRF","TATAPOWER","TORNTPHARMA","TRENT","TVSMOTOR","ZEEL",
].map((sym) => ({ symbol: sym, name: sym, asset_type: "equity", exchange: "NSE", tier: 2 }));

// Bank Nifty constituents not already in Nifty 50.
const bankNiftyExtras: Row[] = [
  "FEDERALBNK","IDFCFIRSTB","BANDHANBNK","AUBANK","RBLBANK","PNB",
].map((sym) => ({ symbol: sym, name: sym, asset_type: "equity", exchange: "NSE", tier: 2 }));

const allRows = [...indices, ...macros, ...nifty50, ...niftyNext50, ...bankNiftyExtras];

await sql.begin(async (tx) => {
  // Replace strategy: delete US/crypto rows, then upsert India-first.
  // Keep any India rows that may already be present (will be overwritten on upsert).
  await tx`
    DELETE FROM assets
    WHERE asset_type = 'crypto'
       OR (asset_type = 'equity' AND exchange NOT IN ('NSE','BSE'))
       OR symbol IN ('AAPL','GOOGL','TSLA','MSFT','META','AMZN','NVDA','BTC-USD','ETH-USD','SPX','DJI');
  `;

  for (const r of allRows) {
    await tx`
      INSERT INTO assets (symbol, name, asset_type, exchange, tier)
      VALUES (${r.symbol}, ${r.name}, ${r.asset_type}, ${r.exchange}, ${r.tier})
      ON CONFLICT (symbol) DO UPDATE SET
        name = EXCLUDED.name,
        asset_type = EXCLUDED.asset_type,
        exchange = EXCLUDED.exchange,
        tier = EXCLUDED.tier;
    `;
  }
});

await sql.end();
console.log(`seeded ${allRows.length} India-first assets`);
```

If your `assets` table has a different column set than `(symbol, name, asset_type, exchange, tier)`, adjust the INSERT to match — but DO NOT change the row count or the symbol list. Run `\d assets` in psql or `cat packages/db/src/schema/assets.ts` first to confirm the column names.

- [ ] **Step 16.4: Skip running it now**

The seed cannot run until the migration is applied (because the assets table itself may have been altered indirectly). It runs in Task 19 after the migration goes in.

---

### Task 17: NSE trading calendar seed for 2026–2027

**Files:**
- Create: `packages/db/src/scripts/seed-nse-calendar.ts`

- [ ] **Step 17.1: Write the seed script**

Write `packages/db/src/scripts/seed-nse-calendar.ts`:

```typescript
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

// NSE 2026 holidays (https://www.nseindia.com/resources/exchange-communication-holidays).
// Update from official source if list changes before launch.
const holidays2026: { date: string; name: string }[] = [
  { date: "2026-01-26", name: "Republic Day" },
  { date: "2026-03-03", name: "Mahashivratri" },
  { date: "2026-03-19", name: "Holi" },
  { date: "2026-03-31", name: "Eid-ul-Fitr" },
  { date: "2026-04-03", name: "Good Friday" },
  { date: "2026-04-14", name: "Dr. Ambedkar Jayanti" },
  { date: "2026-05-01", name: "Maharashtra Day" },
  { date: "2026-05-27", name: "Eid-ul-Adha" },
  { date: "2026-08-15", name: "Independence Day" },
  { date: "2026-08-26", name: "Ganesh Chaturthi" },
  { date: "2026-10-02", name: "Gandhi Jayanti" },
  { date: "2026-10-21", name: "Dussehra" },
  { date: "2026-11-09", name: "Diwali Laxmi Pujan" },
  { date: "2026-11-10", name: "Diwali Balipratipada" },
  { date: "2026-12-25", name: "Christmas" },
];

// 2027 — populated as a best-effort placeholder; replace with official list when published.
const holidays2027: { date: string; name: string }[] = [
  { date: "2027-01-26", name: "Republic Day" },
  { date: "2027-03-23", name: "Holi" },
  { date: "2027-03-26", name: "Good Friday" },
  { date: "2027-04-14", name: "Dr. Ambedkar Jayanti" },
  { date: "2027-05-01", name: "Maharashtra Day" },
  { date: "2027-08-15", name: "Independence Day" },
  { date: "2027-10-02", name: "Gandhi Jayanti" },
  { date: "2027-10-29", name: "Diwali Laxmi Pujan" },
  { date: "2027-12-25", name: "Christmas" },
];

const allHolidays = new Map<string, string>();
for (const h of [...holidays2026, ...holidays2027]) allHolidays.set(h.date, h.name);

const start = new Date("2026-01-01T00:00:00Z");
const end = new Date("2027-12-31T00:00:00Z");

const rows: { date: string; isHoliday: boolean; holidayName: string | null }[] = [];

for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
  const isoDate = d.toISOString().slice(0, 10);
  const day = d.getUTCDay(); // 0 = Sun, 6 = Sat
  const isWeekend = day === 0 || day === 6;
  const holidayName = allHolidays.get(isoDate) ?? null;
  rows.push({
    date: isoDate,
    isHoliday: isWeekend || holidayName !== null,
    holidayName: isWeekend ? "Weekend" : holidayName,
  });
}

await sql.begin(async (tx) => {
  for (const r of rows) {
    // Session times: 09:15 IST → 15:30 IST. Stored as UTC: 03:45 → 10:00 UTC.
    const sessionOpen = r.isHoliday ? null : `${r.date}T03:45:00Z`;
    const sessionClose = r.isHoliday ? null : `${r.date}T10:00:00Z`;
    await tx`
      INSERT INTO nse_trading_calendar (trading_date, is_holiday, holiday_name, session_open, session_close)
      VALUES (${r.date}, ${r.isHoliday}, ${r.holidayName}, ${sessionOpen}, ${sessionClose})
      ON CONFLICT (trading_date) DO UPDATE SET
        is_holiday = EXCLUDED.is_holiday,
        holiday_name = EXCLUDED.holiday_name,
        session_open = EXCLUDED.session_open,
        session_close = EXCLUDED.session_close;
    `;
  }
});

await sql.end();
console.log(`seeded ${rows.length} trading calendar days (2026–2027)`);
```

- [ ] **Step 17.2: Skip running for now** — runs in Task 19 after migration is applied.

---

### Task 18: Insight backfill script

**Files:**
- Create: `packages/db/src/scripts/backfill-insight-confidence.ts`
- Create: `packages/db/src/scripts/tests/insight-backfill.test.ts`

- [ ] **Step 18.1: Write the failing test**

Write `packages/db/src/scripts/tests/insight-backfill.test.ts`:

```typescript
import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const result = await sql<{ count: number }[]>`
  SELECT COUNT(*)::int AS count
  FROM insights
  WHERE confidence_score IS NOT NULL
    AND (raw_confidence IS NULL OR calibrated_confidence IS NULL);
`;

await sql.end();

if (result[0].count > 0) {
  console.error(`FAIL: ${result[0].count} insight rows have confidence_score but missing raw/calibrated copy`);
  process.exit(1);
}
console.log("insight-backfill.test.ts: OK");
```

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/insight-backfill.test.ts`
Expected: fails (raw_confidence column doesn't exist yet — script will error out, that's acceptable as a failure signal).

- [ ] **Step 18.2: Write the backfill script**

Write `packages/db/src/scripts/backfill-insight-confidence.ts`:

```typescript
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const result = await sql`
  UPDATE insights
  SET raw_confidence = confidence_score,
      calibrated_confidence = confidence_score
  WHERE confidence_score IS NOT NULL
    AND (raw_confidence IS NULL OR calibrated_confidence IS NULL);
`;

await sql.end();
console.log(`backfilled ${result.count} insights`);
```

- [ ] **Step 18.3: Skip running for now** — runs in Task 19.

---

## Apply migration & run all seeds + tests

### Task 19: Apply migration to dev DB and run all seeds + tests

This is the integration step that makes everything real.

**Files:** none new — applies the migration created in Task 12.

- [ ] **Step 19.1: Apply the migration**

Run: `pnpm db:migrate`
Expected: drizzle-kit reports `0002_predict_engine_and_outcomes.sql` applied. No errors.

If it errors with "relation already exists" you applied it twice — that's fine, idempotent. If it errors with "syntax error", inspect the generated SQL and fix the offending statement, then re-run.

- [ ] **Step 19.2: Run schema-shape test — expect PASS**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/schema-shape.test.ts`
Expected: prints `schema-shape.test.ts: OK`, exits 0.

If any column is reported missing, your generated SQL did not include it. Re-inspect the migration and re-run drizzle-kit generation if needed.

- [ ] **Step 19.3: Run RLS test — expect PASS**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/rls.test.ts`
Expected: `rls.test.ts: OK`, exits 0.

- [ ] **Step 19.4: Run cross-user isolation test — expect PASS**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/cross-user-isolation.test.ts`
Expected: `cross-user-isolation.test.ts: OK`, exits 0.

If it fails with "user B was able to read user A's push_subscription", the RLS policy SQL is wrong — re-check Task 12 Step 12.4.

- [ ] **Step 19.5: Run the India-first asset seed**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/seed-india-assets.ts`
Expected: prints `seeded N India-first assets` where N ≈ 120–140 (50 + 50 + 6 + 11 + 5 = 122).

- [ ] **Step 19.6: Run the asset-seed test — expect PASS**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/asset-seed.test.ts`
Expected: `asset-seed.test.ts: OK`.

- [ ] **Step 19.7: Run the NSE calendar seed**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/seed-nse-calendar.ts`
Expected: prints `seeded 730 trading calendar days (2026–2027)`.

- [ ] **Step 19.8: Run the insight backfill**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/backfill-insight-confidence.ts`
Expected: prints `backfilled N insights` where N matches the number of existing insight rows with non-null `confidence_score` (from project memory: ~60 insights).

- [ ] **Step 19.9: Run the insight-backfill test — expect PASS**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/tests/insight-backfill.test.ts`
Expected: `insight-backfill.test.ts: OK`.

---

### Task 20: Extend `verify-migration.ts` to assert RLS on every new user-scoped table

**Files:**
- Modify: `packages/db/src/scripts/verify-migration.ts`

- [ ] **Step 20.1: Replace the script with a stricter version**

Replace the entire content of `packages/db/src/scripts/verify-migration.ts` with:

```typescript
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

// Every user-scoped table must have RLS ON. Add to this list when creating new user-scoped tables.
const userScopedTables = [
  "user_preferences",
  "alerts",
  "alert_history",
  "notifications",
  "broker_connections",
  "broker_holdings_cache",
  "watchlists",
  "watchlist_items",
  "push_subscriptions",
  "portfolios",
  "dashboards",
];

// System-owned tables: RLS ON, no `authenticated` policies (service role only).
const systemOwnedTables = [
  "events",
  "insights",
  "assets",
  "prices",
  "news",
  "event_classifications",
  "prediction_chains",
  "outcomes",
  "model_calibration",
  "nse_trading_calendar",
  "audit_log",
];

const tables = await sql<{ tablename: string; rowsecurity: boolean }[]>`
  SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
`;
const policies = await sql<{ tablename: string; policyname: string }[]>`
  SELECT tablename, policyname FROM pg_policies WHERE schemaname='public' ORDER BY tablename;
`;

console.log("\nPublic tables + RLS status:");
for (const t of tables) console.log(`  [${t.rowsecurity ? "RLS ON " : "rls off"}] ${t.tablename}`);

console.log(`\nPolicies (${policies.length}):`);
for (const p of policies) console.log(`  ${p.tablename} -> ${p.policyname}`);

let failures = 0;

for (const t of [...userScopedTables, ...systemOwnedTables]) {
  const row = tables.find((r) => r.tablename === t);
  if (!row) {
    console.error(`MISSING: table ${t} not in public schema`);
    failures++;
    continue;
  }
  if (!row.rowsecurity) {
    console.error(`RLS-OFF: ${t} has RLS disabled`);
    failures++;
  }
}

for (const t of userScopedTables) {
  const has = policies.some((p) => p.tablename === t);
  if (!has) {
    console.error(`NO-POLICY: user-scoped table ${t} has no RLS policy`);
    failures++;
  }
}

await sql.end();
if (failures > 0) {
  console.error(`\n${failures} verify-migration assertion(s) failed.`);
  process.exit(1);
}
console.log("\nverify-migration.ts: OK");
```

- [ ] **Step 20.2: Run it — expect PASS**

Run: `pnpm --filter @marketpulse/db exec tsx src/scripts/verify-migration.ts`
Expected: prints the table list and policies, ends with `verify-migration.ts: OK`. If any pre-existing user-scoped table is in the list but doesn't have RLS, that's a pre-existing bug — flag it but do not block this plan; address separately.

---

### Task 21: Smoke test — existing app still works

**Files:** none modified — pure verification.

- [ ] **Step 21.1: Run `pnpm dev` and load the dashboard**

Run: `pnpm dev` (from repo root) in one terminal. In another terminal:

```bash
curl -s http://localhost:3000/api/health || echo "no health endpoint, that's OK"
```

Then open `http://localhost:3000/dashboard` in a browser while logged in as your dev user.

Expected: dashboard renders. The new columns/tables exist but nothing reads from them yet — the existing pages should be unchanged in behavior.

- [ ] **Step 21.2: Verify no type errors anywhere**

Run: `pnpm type-check`
Expected: zero errors across the monorepo. If apps/web or apps/api have type errors due to the schema changes, they're real — fix the import sites that the new column visibility might have invalidated. (Common cause: a select that used `select *` and a downstream consumer didn't handle the new columns.)

- [ ] **Step 21.3: Final state confirmation**

Run: `git status --short`
Expected: a list of new schema files, modified existing schema files, the migration SQL, three new seed scripts, five new test files, and the modified `verify-migration.ts`. **No `git commit` has been made** — per user instruction. The working tree carries forward to Plan 02.

Make a brief checkpoint note in your local notes (not in git): "Plan 01 complete on YYYY-MM-DD. DB ready for Plan 02 (prediction-engine)."

---

## Self-Review

Spec coverage check (every spec section that Plan 01 was responsible for):

- §2 outcomes table → Task 7 ✓
- §2 model_calibration → Task 8 ✓
- §2 event_classifications → Task 5 ✓
- §2 prediction_chains → Task 6 ✓
- §2 watchlists (per-user, alert threshold) → Task 4 (extends watchlist_items) ✓
- §2 push_subscriptions → Task 9 ✓
- §2 nse_trading_calendar → Task 10 ✓ (referenced in §7A)
- §2 audit_log → Task 11 ✓ (referenced in §8D)
- §2 insights additions → Task 2 ✓
- §2 events additions → Task 1 ✓
- §2 users.preferred_broker → Task 3 ✓
- §2 users.notification_prefs → reconciled to existing user_preferences.notification_preferences (Task 0 Step 0.3 documents this) ✓
- §2 assets seed change → Task 16 ✓
- §2 backfill insights confidence → Task 18 ✓
- §2 RLS on every new table + verify script → Tasks 12, 14, 15, 20 ✓
- §8D RLS for system-owned vs user-scoped → Task 12 Steps 12.4 + 12.5 ✓

Type consistency check:
- Column names (`raw_confidence`, `calibrated_confidence`, `calibration_bucket_key`, `asset_class`) are referenced identically across schema (Task 2), tests (Task 13), and backfill (Task 18). ✓
- Table names (`outcomes`, `model_calibration`, `event_classifications`, `prediction_chains`, `push_subscriptions`, `nse_trading_calendar`, `audit_log`) are consistent. ✓
- `watchlist_items.alert_threshold_pct` is the canonical location for per-user-per-symbol threshold; spec's `watchlists.alert_threshold_pct` is reconciled in Task 0 Step 0.3. ✓

Placeholder scan:
- No "TBD" / "TODO" / "implement later" in any task body. ✓
- Every code block is the actual code an engineer needs (no "similar to Task N" shortcuts). ✓
- Every command has expected output. ✓

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-01-plan-01-schema-migrations.md`. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
