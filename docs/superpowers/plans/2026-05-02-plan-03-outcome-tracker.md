# Plan 03 — Outcome Tracker & Calibration Recompute Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use `- [ ]` checkboxes.

**Goal:** Build `packages/outcome-tracker` — the closed feedback loop. A scheduled job resolves pending `outcomes` rows by fetching realized prices at horizon-end, computes `hit`/`return_pct`, and triggers `model_calibration` recompute per affected bucket. After this plan, every prediction the engine makes will be measured and the model's confidence numbers will start self-correcting.

**Architecture:** `outcomeTracker.resolveDue()` runs every 15 min via QStash cron. Pure pricing math separated from DB I/O so it's unit-testable. Calibration recompute is a deterministic function of the last N resolved outcomes per bucket. Price source priority: NSE bhavcopy (when wired in Plan 04) → Finnhub (existing API key) → cached realtime tick. v1 ships with **Finnhub primary + cached fallback**; NSE bhavcopy hooks left as `TODO` markers.

**Tech stack:** TypeScript ESM, Drizzle, postgres.js, vitest 2.1, Anthropic-style retry/backoff for HTTP, Redis (Upstash) for cooldown locks.

---

## Plan-wide rules

1. **No `git commit` anywhere.** Same as Plans 01/02.
2. Tests via vitest. Calibration math has 100% unit coverage; resolver has live-DB integration tests.
3. The 15-min QStash schedule is **registered in code only** (a `apps/api/src/jobs/resolve-outcomes.ts` handler). Actual cron registration in Upstash is a deploy step (Plan 10's checklist), not this plan.
4. **Idempotency:** the resolver job claims rows by `UPDATE … SET resolved_at = NOW() … RETURNING id` so two concurrent runs cannot double-resolve the same outcome.
5. Calibration writes go to `model_calibration` table (Plan 01); read by the calibrator at predict time (Plan 02 already consumes it).

---

## File structure

```
packages/outcome-tracker/
  package.json                                NEW
  tsconfig.json                               NEW
  vitest.config.ts                            NEW
  src/
    index.ts                                  NEW
    types.ts                                  NEW   ResolutionInput, ResolutionResult, etc.
    direction.ts                              NEW   pure math (priceA, priceB, threshold) → realizedDirection
    resolver.ts                                NEW   the resolveDue() job — claim, fetch price, write outcome, trigger calibration
    price-fetch.ts                             NEW   Finnhub primary, cached realtime fallback; pluggable
    calibration.ts                             NEW   recomputeBucket(bucketKey)
    __tests__/
      direction.test.ts                       NEW   pure unit
      calibration.test.ts                     NEW   pure unit (mock DB rows)
      price-fetch.test.ts                     NEW   mocked fetch
      resolver.test.ts                        NEW   live-DB; insert outcome row, run resolver, assert it resolved

apps/api/src/jobs/
  resolve-outcomes.ts                          NEW   QStash handler that calls outcomeTracker.resolveDue()

apps/api/src/jobs/index.ts                     MOD   register the new handler

apps/api/package.json                          MOD   add @marketpulse/outcome-tracker workspace dep

docs/DEPLOY.md                                 MOD   add the new QStash schedule entry (`*/15 * * * *` → /jobs/resolve-outcomes)
```

---

## Task 1 — Bootstrap `packages/outcome-tracker`

**Files:**
- Create: `packages/outcome-tracker/package.json`, `tsconfig.json`, `vitest.config.ts`

- [ ] **1.1 `package.json`:**

```json
{
  "name": "@marketpulse/outcome-tracker",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": { ".": "./src/index.ts" },
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "@marketpulse/db": "workspace:*",
    "@marketpulse/shared": "workspace:*",
    "drizzle-orm": "^0.39.0",
    "postgres": "^3.4.5"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "typescript": "^5.7.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **1.2 `tsconfig.json`** (copy `packages/prediction-engine/tsconfig.json` style):

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "lib": ["ES2022"],
    "types": ["node"]
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **1.3 `vitest.config.ts`:**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
    testTimeout: 15_000,
  },
});
```

- [ ] **1.4 Install + type-check empty package**

```bash
pnpm install
pnpm --filter @marketpulse/outcome-tracker exec tsc --noEmit
```

Expected: no errors (no source files yet).

---

## Task 2 — `types.ts`

**Files:** Create: `packages/outcome-tracker/src/types.ts`

- [ ] **2.1 Write:**

```typescript
export type Direction = "up" | "down" | "unclear" | "flat";
export type Horizon = "intraday" | "short" | "medium" | "long";
export type AssetClass = "equity" | "index" | "fx" | "commodity";
export type ResolutionSource = "nse" | "finnhub" | "cached" | "halted";

export interface PendingOutcomeRow {
  id: string;
  insightId: string;
  symbol: string;
  predictedDirection: Direction;
  predictedHorizon: Horizon;
  horizonEndsAt: Date;
  priceAtPrediction: number;
  assetClass: AssetClass;
  category: string;
  model: string;
  rawConfidence: number;
}

export interface ResolutionResult {
  outcomeId: string;
  resolved: boolean;
  realizedDirection: Direction | null;
  hit: boolean | null;
  returnPct: number | null;
  resolutionSource: ResolutionSource;
  error: string | null;
}

export interface CalibrationUpdate {
  bucketKey: string;
  nResolved: number;
  nHits: number;
  hitRate: number;
  brierScore: number;
  confidenceCorrection: number;
}

export interface PriceLookup {
  symbol: string;
  ts: Date;
  price: number;
  source: ResolutionSource;
}

export const FLAT_THRESHOLD_PCT = 0.3;        // |return| < 0.3% → "flat"
export const CALIBRATION_WINDOW_DAYS = 90;
export const CALIBRATION_MAX_ROWS = 200;
export const CALIBRATION_MIN_N = 30;
export const CORRECTION_CLAMP = { lo: 0.4, hi: 1.4 } as const;
```

- [ ] **2.2 Type-check.**

---

## Task 3 — `direction.ts` (pure math)

**Files:**
- Create: `packages/outcome-tracker/src/direction.ts`
- Create: `packages/outcome-tracker/src/__tests__/direction.test.ts`

- [ ] **3.1 Write `direction.ts`:**

```typescript
import type { Direction } from "./types";
import { FLAT_THRESHOLD_PCT } from "./types";

export function computeRealizedDirection(priceAtPrediction: number, priceAtHorizon: number): Direction {
  if (priceAtPrediction <= 0) return "unclear";
  const returnPct = ((priceAtHorizon - priceAtPrediction) / priceAtPrediction) * 100;
  if (Math.abs(returnPct) < FLAT_THRESHOLD_PCT) return "flat";
  return returnPct > 0 ? "up" : "down";
}

export function computeReturnPct(priceAtPrediction: number, priceAtHorizon: number): number {
  if (priceAtPrediction <= 0) return 0;
  return Number((((priceAtHorizon - priceAtPrediction) / priceAtPrediction) * 100).toFixed(4));
}

export function isHit(predicted: Direction, realized: Direction): boolean {
  // "unclear" prediction is a hit only when realized is "flat"
  if (predicted === "unclear") return realized === "flat";
  return predicted === realized;
}
```

- [ ] **3.2 Write `__tests__/direction.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { computeRealizedDirection, computeReturnPct, isHit } from "../direction";

describe("computeRealizedDirection", () => {
  it("classifies up", () => expect(computeRealizedDirection(100, 102)).toBe("up"));
  it("classifies down", () => expect(computeRealizedDirection(100, 98)).toBe("down"));
  it("classifies flat under 0.3%", () => expect(computeRealizedDirection(100, 100.2)).toBe("flat"));
  it("classifies flat at exactly threshold", () => {
    // |return| = 0.3% exactly → not flat (strict <)
    expect(computeRealizedDirection(100, 100.3)).toBe("up");
  });
  it("returns unclear for non-positive base price", () => {
    expect(computeRealizedDirection(0, 5)).toBe("unclear");
    expect(computeRealizedDirection(-1, 5)).toBe("unclear");
  });
});

describe("computeReturnPct", () => {
  it("positive return", () => expect(computeReturnPct(100, 105)).toBe(5));
  it("negative return", () => expect(computeReturnPct(100, 95)).toBe(-5));
  it("rounds to 4 decimals", () => expect(computeReturnPct(100, 100.12345)).toBe(0.1234));
  it("zero base price → 0", () => expect(computeReturnPct(0, 5)).toBe(0));
});

describe("isHit", () => {
  it("up matches up", () => expect(isHit("up", "up")).toBe(true));
  it("down matches down", () => expect(isHit("down", "down")).toBe(true));
  it("up vs down → miss", () => expect(isHit("up", "down")).toBe(false));
  it("unclear vs flat → hit", () => expect(isHit("unclear", "flat")).toBe(true));
  it("unclear vs up → miss", () => expect(isHit("unclear", "up")).toBe(false));
  it("up vs flat → miss", () => expect(isHit("up", "flat")).toBe(false));
});
```

- [ ] **3.3 Run:** `pnpm --filter @marketpulse/outcome-tracker test src/__tests__/direction.test.ts` → 14 pass.

---

## Task 4 — `calibration.ts` recompute

**Files:**
- Create: `packages/outcome-tracker/src/calibration.ts`
- Create: `packages/outcome-tracker/src/__tests__/calibration.test.ts`

- [ ] **4.1 Write `calibration.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { CalibrationUpdate } from "./types";
import {
  CALIBRATION_WINDOW_DAYS,
  CALIBRATION_MAX_ROWS,
  CALIBRATION_MIN_N,
  CORRECTION_CLAMP,
} from "./types";

interface ResolvedRow {
  hit: boolean | null;
  raw_confidence: number;
  calibrated_confidence: number;
}

export function computeCorrection(rows: ResolvedRow[]): {
  nResolved: number;
  nHits: number;
  hitRate: number;
  brierScore: number;
  correction: number;
} {
  const n = rows.length;
  if (n === 0) {
    return { nResolved: 0, nHits: 0, hitRate: 0, brierScore: 0, correction: 1 };
  }
  const hits = rows.filter((r) => r.hit === true).length;
  const hitRate = hits / n;
  const brier = mean(rows.map((r) => {
    const conf = r.calibrated_confidence;
    const realized = r.hit ? 1 : 0;
    return (conf - realized) ** 2;
  }));
  const avgConfidence = mean(rows.map((r) => r.raw_confidence));

  let correction = 1;
  if (avgConfidence > 0) {
    // Beta(2,2) prior smoothing: (hits + 2) / (avg_conf*n + 4) — prevents wild swings on small n
    correction = (hits + 2) / (avgConfidence * n + 4);
  }
  correction = Math.max(CORRECTION_CLAMP.lo, Math.min(CORRECTION_CLAMP.hi, correction));

  return { nResolved: n, nHits: hits, hitRate, brierScore: brier, correction };
}

function mean(xs: number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

interface BucketParts {
  category: string;
  assetClass: string;
  horizon: string;
  model: string;
}

export function parseBucketKey(key: string): BucketParts | null {
  const parts = key.split(":");
  if (parts.length !== 4) return null;
  return { category: parts[0]!, assetClass: parts[1]!, horizon: parts[2]!, model: parts[3]! };
}

export async function recomputeBucket(bucketKey: string): Promise<CalibrationUpdate | null> {
  const parts = parseBucketKey(bucketKey);
  if (!parts) return null;

  const rows = (await db.execute(sql`
    SELECT o.hit,
           i.raw_confidence::float AS raw_confidence,
           i.calibrated_confidence::float AS calibrated_confidence
    FROM outcomes o
    JOIN insights i ON i.id = o.insight_id
    JOIN events e ON e.id = i.triggering_event_id
    WHERE i.calibration_bucket_key = ${bucketKey}
      AND o.resolved_at IS NOT NULL
      AND o.hit IS NOT NULL
      AND o.resolved_at >= NOW() - (${CALIBRATION_WINDOW_DAYS} || ' days')::interval
    ORDER BY o.resolved_at DESC
    LIMIT ${CALIBRATION_MAX_ROWS};
  `)) as unknown as ResolvedRow[];

  const stats = computeCorrection(rows);

  await db.execute(sql`
    INSERT INTO model_calibration (
      bucket_key, category, asset_class, horizon, model,
      n_predictions, n_resolved, n_hits, hit_rate, brier_score,
      confidence_correction, window_days, last_updated
    ) VALUES (
      ${bucketKey}, ${parts.category}, ${parts.assetClass}, ${parts.horizon}, ${parts.model},
      ${stats.nResolved}, ${stats.nResolved}, ${stats.nHits}, ${stats.hitRate}, ${stats.brierScore},
      ${stats.correction}, ${CALIBRATION_WINDOW_DAYS}, NOW()
    )
    ON CONFLICT (bucket_key) DO UPDATE SET
      n_predictions = EXCLUDED.n_predictions,
      n_resolved = EXCLUDED.n_resolved,
      n_hits = EXCLUDED.n_hits,
      hit_rate = EXCLUDED.hit_rate,
      brier_score = EXCLUDED.brier_score,
      confidence_correction = EXCLUDED.confidence_correction,
      window_days = EXCLUDED.window_days,
      last_updated = NOW();
  `);

  return {
    bucketKey,
    nResolved: stats.nResolved,
    nHits: stats.nHits,
    hitRate: stats.hitRate,
    brierScore: stats.brierScore,
    confidenceCorrection: stats.correction,
  };
}
```

- [ ] **4.2 Write `__tests__/calibration.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { computeCorrection, parseBucketKey } from "../calibration";

describe("parseBucketKey", () => {
  it("splits the canonical 4-part key", () => {
    expect(parseBucketKey("macro:equity:short:claude-opus-4-7")).toEqual({
      category: "macro", assetClass: "equity", horizon: "short", model: "claude-opus-4-7",
    });
  });
  it("returns null for malformed key", () => {
    expect(parseBucketKey("only:three:parts")).toBeNull();
    expect(parseBucketKey("")).toBeNull();
  });
});

describe("computeCorrection", () => {
  it("empty rows → correction 1, all zeros", () => {
    const r = computeCorrection([]);
    expect(r).toEqual({ nResolved: 0, nHits: 0, hitRate: 0, brierScore: 0, correction: 1 });
  });

  it("perfect calibration: 7/10 hits with avg confidence 0.7 → correction near 1", () => {
    const rows = [
      ...Array(7).fill({ hit: true, raw_confidence: 0.7, calibrated_confidence: 0.7 }),
      ...Array(3).fill({ hit: false, raw_confidence: 0.7, calibrated_confidence: 0.7 }),
    ];
    const r = computeCorrection(rows);
    expect(r.hitRate).toBe(0.7);
    // (7 + 2) / (0.7 * 10 + 4) = 9 / 11 ≈ 0.818
    expect(r.correction).toBeCloseTo(0.818, 2);
  });

  it("over-confident model: 5/10 hits at 0.9 confidence → correction below 1", () => {
    const rows = [
      ...Array(5).fill({ hit: true, raw_confidence: 0.9, calibrated_confidence: 0.9 }),
      ...Array(5).fill({ hit: false, raw_confidence: 0.9, calibrated_confidence: 0.9 }),
    ];
    const r = computeCorrection(rows);
    // (5 + 2) / (0.9 * 10 + 4) = 7 / 13 ≈ 0.538
    expect(r.correction).toBeCloseTo(0.538, 2);
    expect(r.correction).toBeLessThan(1);
  });

  it("under-confident model: 9/10 hits at 0.5 confidence → correction above 1", () => {
    const rows = [
      ...Array(9).fill({ hit: true, raw_confidence: 0.5, calibrated_confidence: 0.5 }),
      ...Array(1).fill({ hit: false, raw_confidence: 0.5, calibrated_confidence: 0.5 }),
    ];
    const r = computeCorrection(rows);
    // (9 + 2) / (0.5 * 10 + 4) = 11 / 9 ≈ 1.222
    expect(r.correction).toBeCloseTo(1.222, 2);
    expect(r.correction).toBeGreaterThan(1);
  });

  it("clamps correction to upper bound 1.4", () => {
    const rows = Array(50).fill({ hit: true, raw_confidence: 0.1, calibrated_confidence: 0.1 });
    const r = computeCorrection(rows);
    // (50 + 2) / (0.1 * 50 + 4) = 52 / 9 ≈ 5.78 → clamped to 1.4
    expect(r.correction).toBe(1.4);
  });

  it("clamps correction to lower bound 0.4", () => {
    const rows = Array(50).fill({ hit: false, raw_confidence: 0.9, calibrated_confidence: 0.9 });
    const r = computeCorrection(rows);
    // (0 + 2) / (0.9 * 50 + 4) = 2 / 49 ≈ 0.041 → clamped to 0.4
    expect(r.correction).toBe(0.4);
  });

  it("brier score is squared error vs realized", () => {
    const rows = [
      { hit: true, raw_confidence: 1.0, calibrated_confidence: 1.0 },     // (1-1)^2 = 0
      { hit: false, raw_confidence: 0.0, calibrated_confidence: 0.0 },    // (0-0)^2 = 0
      { hit: true, raw_confidence: 0.5, calibrated_confidence: 0.5 },     // (0.5-1)^2 = 0.25
      { hit: false, raw_confidence: 0.5, calibrated_confidence: 0.5 },    // (0.5-0)^2 = 0.25
    ];
    const r = computeCorrection(rows);
    // Brier = mean(0, 0, 0.25, 0.25) = 0.125
    expect(r.brierScore).toBeCloseTo(0.125, 4);
  });
});
```

- [ ] **4.3 Run:** `pnpm --filter @marketpulse/outcome-tracker test src/__tests__/calibration.test.ts` → 9 pass.

---

## Task 5 — `price-fetch.ts`

**Files:**
- Create: `packages/outcome-tracker/src/price-fetch.ts`
- Create: `packages/outcome-tracker/src/__tests__/price-fetch.test.ts`

- [ ] **5.1 Write `price-fetch.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { PriceLookup, ResolutionSource } from "./types";

const FINNHUB_BASE = process.env.FINNHUB_BASE_URL ?? "https://finnhub.io/api/v1";

interface FinnhubQuote {
  c: number;   // current
  h: number;
  l: number;
  o: number;
  t: number;   // timestamp seconds
}

// Symbols that Finnhub doesn't carry under their plain symbol — needs prefixing.
function finnhubSymbol(symbol: string): string {
  // NSE equities use ".NS" suffix on Finnhub; indices use ^ prefix isn't supported on free tier.
  const isIndex = ["NIFTY50", "BANKNIFTY", "SENSEX", "NIFTYIT", "NIFTYAUTO", "NIFTYPHARMA",
                   "NIFTYFMCG", "NIFTYMETAL", "NIFTYREALTY", "NIFTYENERGY", "NIFTYMID100"].includes(symbol);
  const isMacro = ["INRUSD", "BRENT", "WTI", "XAU", "MCXGOLD", "INDIAVIX"].includes(symbol);
  if (isIndex || isMacro) return symbol;       // free tier may not have these; resolver falls back to cached
  return `${symbol}.NS`;
}

export async function fetchPriceFromFinnhub(symbol: string, asOf: Date): Promise<PriceLookup | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return null;

  // Finnhub `/quote` returns latest only. Use `/stock/candle` for historical.
  const targetSec = Math.floor(asOf.getTime() / 1000);
  const fromSec = targetSec - 86400;
  const toSec = targetSec + 86400;
  const url = `${FINNHUB_BASE}/stock/candle?symbol=${encodeURIComponent(finnhubSymbol(symbol))}&resolution=D&from=${fromSec}&to=${toSec}&token=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as { s: string; c?: number[]; t?: number[] };
  if (data.s !== "ok" || !data.c?.length || !data.t?.length) return null;

  // Pick the bar closest to `asOf`.
  let bestIdx = 0;
  let bestDelta = Math.abs(data.t[0]! - targetSec);
  for (let i = 1; i < data.t.length; i++) {
    const d = Math.abs(data.t[i]! - targetSec);
    if (d < bestDelta) { bestDelta = d; bestIdx = i; }
  }
  return {
    symbol,
    ts: new Date(data.t[bestIdx]! * 1000),
    price: data.c[bestIdx]!,
    source: "finnhub" as ResolutionSource,
  };
}

export async function fetchCachedPrice(symbol: string, asOf: Date): Promise<PriceLookup | null> {
  // Use the latest tick within ±60s of asOf from `asset_prices`.
  const lo = new Date(asOf.getTime() - 60_000).toISOString();
  const hi = new Date(asOf.getTime() + 60_000).toISOString();
  const rows = (await db.execute(sql`
    SELECT price::float AS price, timestamp AS ts
    FROM asset_prices
    WHERE symbol = ${symbol}
      AND timestamp BETWEEN ${lo}::timestamptz AND ${hi}::timestamptz
    ORDER BY ABS(EXTRACT(EPOCH FROM (timestamp - ${asOf.toISOString()}::timestamptz)))
    LIMIT 1;
  `)) as unknown as { price: number; ts: Date }[];
  if (!rows[0]) return null;
  return { symbol, ts: rows[0].ts, price: rows[0].price, source: "cached" };
}

export async function fetchPriceAt(symbol: string, asOf: Date): Promise<PriceLookup | null> {
  // Priority order: NSE bhavcopy (TODO Plan 04) → Finnhub → cached realtime tick.
  // For v1, Finnhub primary, cached fallback.
  try {
    const finn = await fetchPriceFromFinnhub(symbol, asOf);
    if (finn !== null) return finn;
  } catch (_) { /* fall through */ }
  return fetchCachedPrice(symbol, asOf);
}
```

- [ ] **5.2 Write `__tests__/price-fetch.test.ts`:**

```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchPriceFromFinnhub } from "../price-fetch";

const ORIG_FETCH = globalThis.fetch;
const ORIG_KEY = process.env.FINNHUB_API_KEY;

beforeEach(() => { process.env.FINNHUB_API_KEY = "test-key"; });
afterEach(() => { globalThis.fetch = ORIG_FETCH; process.env.FINNHUB_API_KEY = ORIG_KEY; });

describe("fetchPriceFromFinnhub", () => {
  it("returns null when API key missing", async () => {
    delete process.env.FINNHUB_API_KEY;
    const r = await fetchPriceFromFinnhub("RELIANCE", new Date());
    expect(r).toBeNull();
  });

  it("returns null on non-ok response", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 }) as typeof fetch;
    const r = await fetchPriceFromFinnhub("RELIANCE", new Date());
    expect(r).toBeNull();
  });

  it("returns null on bad payload", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true, json: () => Promise.resolve({ s: "no_data" })
    }) as typeof fetch;
    const r = await fetchPriceFromFinnhub("RELIANCE", new Date());
    expect(r).toBeNull();
  });

  it("picks the bar closest to asOf", async () => {
    const asOf = new Date("2026-05-04T10:00:00Z");      // unix sec = 1778162400
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        s: "ok",
        c: [100, 110, 120],
        t: [1778162400 - 7200, 1778162400 - 100, 1778162400 + 86400],
      }),
    }) as typeof fetch;
    const r = await fetchPriceFromFinnhub("RELIANCE", asOf);
    expect(r?.price).toBe(110);
    expect(r?.source).toBe("finnhub");
  });
});
```

- [ ] **5.3 Run:** `pnpm --filter @marketpulse/outcome-tracker test src/__tests__/price-fetch.test.ts` → 4 pass.

---

## Task 6 — `resolver.ts` (the job)

**Files:**
- Create: `packages/outcome-tracker/src/resolver.ts`

- [ ] **6.1 Write `resolver.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { PendingOutcomeRow, ResolutionResult } from "./types";
import { computeRealizedDirection, computeReturnPct, isHit } from "./direction";
import { fetchPriceAt } from "./price-fetch";
import { recomputeBucket } from "./calibration";

interface PendingRow {
  outcome_id: string;
  insight_id: string;
  symbol: string;
  predicted_direction: string;
  predicted_horizon: string;
  horizon_ends_at: Date;
  price_at_prediction: string;
  asset_class: string | null;
  bucket_key: string | null;
}

export interface ResolveSummary {
  attempted: number;
  resolved: number;
  failed: number;
  bucketsRecomputed: number;
  results: ResolutionResult[];
}

export async function resolveDue(opts: { batchSize?: number; now?: Date } = {}): Promise<ResolveSummary> {
  const batchSize = opts.batchSize ?? 100;
  const now = opts.now ?? new Date();

  // Claim pending outcomes whose horizon has ended.
  // We DON'T pre-set resolved_at — we set it on success in a per-row UPDATE so failures stay claimable next run.
  const pending = (await db.execute(sql`
    SELECT
      o.id AS outcome_id,
      o.insight_id,
      o.symbol,
      o.predicted_direction,
      o.predicted_horizon,
      o.horizon_ends_at,
      o.price_at_prediction::text AS price_at_prediction,
      i.asset_class,
      i.calibration_bucket_key AS bucket_key
    FROM outcomes o
    JOIN insights i ON i.id = o.insight_id
    WHERE o.resolved_at IS NULL
      AND o.horizon_ends_at <= ${now.toISOString()}::timestamptz
    ORDER BY o.horizon_ends_at
    LIMIT ${batchSize};
  `)) as unknown as PendingRow[];

  const results: ResolutionResult[] = [];
  const bucketsToRecompute = new Set<string>();

  for (const row of pending) {
    const result = await resolveOne(row);
    results.push(result);
    if (result.resolved && row.bucket_key) bucketsToRecompute.add(row.bucket_key);
  }

  let bucketsRecomputed = 0;
  for (const key of bucketsToRecompute) {
    try {
      await recomputeBucket(key);
      bucketsRecomputed++;
    } catch (e) {
      console.error(`[resolver] recomputeBucket(${key}) failed:`, e);
    }
  }

  const resolved = results.filter((r) => r.resolved).length;
  return {
    attempted: results.length,
    resolved,
    failed: results.length - resolved,
    bucketsRecomputed,
    results,
  };
}

async function resolveOne(row: PendingRow): Promise<ResolutionResult> {
  const priceAtPrediction = Number(row.price_at_prediction);
  // If the prediction was made with priceAtPrediction = 0 (price feed not yet wired in earlier plans),
  // we cannot compute a return. Mark resolution_source = "halted" and skip.
  if (!isFinite(priceAtPrediction) || priceAtPrediction <= 0) {
    await db.execute(sql`
      UPDATE outcomes
      SET resolution_source = 'halted', resolved_at = NOW()
      WHERE id = ${row.outcome_id};
    `);
    return {
      outcomeId: row.outcome_id,
      resolved: true,                     // resolved-as-halted (excluded from calibration)
      realizedDirection: null,
      hit: null,
      returnPct: null,
      resolutionSource: "halted",
      error: "price_at_prediction was zero/negative; insight predates price-feed wiring",
    };
  }

  const lookup = await fetchPriceAt(row.symbol, row.horizon_ends_at);
  if (!lookup) {
    return {
      outcomeId: row.outcome_id,
      resolved: false,
      realizedDirection: null,
      hit: null,
      returnPct: null,
      resolutionSource: "cached",
      error: "no_price_available",
    };
  }

  const realized = computeRealizedDirection(priceAtPrediction, lookup.price);
  const returnPct = computeReturnPct(priceAtPrediction, lookup.price);
  const hit = isHit(row.predicted_direction as Parameters<typeof isHit>[0], realized);

  // Atomic claim: only update if still unresolved.
  const updated = (await db.execute(sql`
    UPDATE outcomes
    SET price_at_horizon = ${lookup.price},
        realized_direction = ${realized},
        hit = ${hit},
        return_pct = ${returnPct},
        resolved_at = NOW(),
        resolution_source = ${lookup.source}
    WHERE id = ${row.outcome_id} AND resolved_at IS NULL
    RETURNING id;
  `)) as unknown as { id: string }[];

  if (updated.length === 0) {
    // Another worker beat us — that's fine.
    return {
      outcomeId: row.outcome_id,
      resolved: false,
      realizedDirection: null,
      hit: null,
      returnPct: null,
      resolutionSource: lookup.source,
      error: "already_resolved_by_another_worker",
    };
  }

  return {
    outcomeId: row.outcome_id,
    resolved: true,
    realizedDirection: realized,
    hit,
    returnPct,
    resolutionSource: lookup.source,
    error: null,
  };
}
```

---

## Task 7 — `__tests__/resolver.test.ts` (live DB)

**Files:**
- Create: `packages/outcome-tracker/src/__tests__/resolver.test.ts`

- [ ] **7.1 Write the test:**

```typescript
import { describe, it, expect, vi } from "vitest";
import postgres from "postgres";

vi.mock("../price-fetch", () => ({
  fetchPriceAt: vi.fn(async (_symbol: string, _asOf: Date) => ({
    symbol: _symbol,
    ts: _asOf,
    price: 105,
    source: "cached" as const,
  })),
}));

import { resolveDue } from "../resolver";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("resolveDue (live DB, mocked price)", () => {
  it("resolves a synthetic outcome end-to-end", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

    // Use an existing insight; if none, skip.
    const insight = await sql<{ id: string; symbol: string }[]>`
      SELECT id, symbol FROM insights ORDER BY created_at DESC LIMIT 1;
    `;
    if (!insight[0]) { await sql.end(); return; }

    // Insert a synthetic pending outcome whose horizon has already passed.
    const inserted = await sql<{ id: string }[]>`
      INSERT INTO outcomes (insight_id, symbol, predicted_direction, predicted_horizon, horizon_ends_at, price_at_prediction)
      VALUES (${insight[0].id}, ${insight[0].symbol}, 'up', 'intraday', NOW() - interval '1 hour', 100)
      ON CONFLICT (insight_id) DO UPDATE SET
        predicted_direction = 'up',
        horizon_ends_at = NOW() - interval '1 hour',
        resolved_at = NULL,
        price_at_horizon = NULL,
        realized_direction = NULL,
        hit = NULL,
        return_pct = NULL,
        resolution_source = NULL,
        price_at_prediction = 100
      RETURNING id;
    `;
    const outcomeId = inserted[0]!.id;

    const summary = await resolveDue({ batchSize: 50 });
    expect(summary.attempted).toBeGreaterThan(0);

    const final = await sql<{ resolved_at: Date | null; hit: boolean | null; realized_direction: string | null; return_pct: string | null }[]>`
      SELECT resolved_at, hit, realized_direction, return_pct FROM outcomes WHERE id = ${outcomeId};
    `;
    expect(final[0]!.resolved_at).not.toBeNull();
    expect(final[0]!.hit).toBe(true);                                 // 100 → 105 = up; predicted up → hit
    expect(final[0]!.realized_direction).toBe("up");
    expect(Number(final[0]!.return_pct)).toBeCloseTo(5, 4);

    // Cleanup
    await sql`DELETE FROM outcomes WHERE id = ${outcomeId};`;
    await sql.end();
  }, 30_000);
});
```

- [ ] **7.2 Run:** `pnpm --filter @marketpulse/outcome-tracker test src/__tests__/resolver.test.ts` → 1 pass.

---

## Task 8 — `index.ts`

**Files:** Create: `packages/outcome-tracker/src/index.ts`

- [ ] **8.1 Write:**

```typescript
export { resolveDue } from "./resolver";
export type { ResolveSummary } from "./resolver";
export { recomputeBucket, computeCorrection, parseBucketKey } from "./calibration";
export { computeRealizedDirection, computeReturnPct, isHit } from "./direction";
export { fetchPriceAt, fetchPriceFromFinnhub, fetchCachedPrice } from "./price-fetch";
export * from "./types";
```

- [ ] **8.2 Run all unit tests:** `pnpm --filter @marketpulse/outcome-tracker test` → all pass.

---

## Task 9 — Wire into `apps/api`

**Files:**
- Create: `apps/api/src/jobs/resolve-outcomes.ts`
- Modify: `apps/api/src/jobs/index.ts` (register handler)
- Modify: `apps/api/package.json` (add workspace dep)

- [ ] **9.1 Add workspace dep**

Edit `apps/api/package.json`. In `"dependencies"`, add:

```json
    "@marketpulse/outcome-tracker": "workspace:*",
```

Run `pnpm install` from repo root.

- [ ] **9.2 Write `resolve-outcomes.ts`:**

```typescript
import { resolveDue } from "@marketpulse/outcome-tracker";

export async function runResolveOutcomes(): Promise<{ ok: true; summary: Awaited<ReturnType<typeof resolveDue>> }> {
  const summary = await resolveDue({ batchSize: 200 });
  console.log(
    `[resolve-outcomes] attempted=${summary.attempted} resolved=${summary.resolved} failed=${summary.failed} bucketsRecomputed=${summary.bucketsRecomputed}`,
  );
  return { ok: true, summary };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  runResolveOutcomes().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
```

- [ ] **9.3 Register in `apps/api/src/jobs/index.ts`**

Read the existing file to see how `ingest-gdelt` and other handlers register their HTTP routes (looking for the `Hono` `app.post('/jobs/ingest-gdelt', ...)` style). Mirror that pattern for `/jobs/resolve-outcomes`. The handler should:

1. Verify the QStash signature (existing pattern in the file).
2. Call `runResolveOutcomes()`.
3. Return JSON `{ ok: true, summary }`.

If the registration shape is unclear from reading, add the route inline:

```typescript
import { runResolveOutcomes } from "./resolve-outcomes.js";

// inside the existing jobs router setup:
app.post("/jobs/resolve-outcomes", verifyQstashSignature, async (c) => {
  const result = await runResolveOutcomes();
  return c.json(result);
});

// And for manual triggering:
app.post("/jobs/resolve-outcomes/manual", verifyInternalKey, async (c) => {
  const result = await runResolveOutcomes();
  return c.json(result);
});
```

(Use the EXACT helper names — `verifyQstashSignature`, `verifyInternalKey`, etc. — that the existing code uses. Read the file first; do not invent helpers.)

- [ ] **9.4 Type-check API:**

```bash
pnpm --filter @marketpulse/api exec tsc --noEmit
```

Expected: zero new errors. Pre-existing errors (legacy widgets etc.) stay.

---

## Task 10 — Update DEPLOY.md schedule entry

**Files:**
- Modify: `docs/DEPLOY.md`

- [ ] **10.1 Find the QStash schedules table**

Search `docs/DEPLOY.md` for the `## 4. QStash` section. It already has 3 entries (`ingest-gdelt`, `backfill-insights`, `sync-holdings`).

- [ ] **10.2 Add a 4th entry**

Insert into the table after `sync-holdings`:

```
| `*/15 * * * *` | `https://API_URL/jobs/resolve-outcomes` | `{}` | Resolve due outcomes + recompute calibration buckets |
```

And in the manual-trigger curl block, add:

```bash
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/resolve-outcomes/manual
```

---

## Task 11 — Final verification

- [ ] **11.1 Repo type-check**

```bash
pnpm type-check 2>&1 | tail -10
```

Expected: only `apps/web` errors (pre-existing); all other packages clean including new `@marketpulse/outcome-tracker`.

- [ ] **11.2 Full outcome-tracker test suite**

```bash
set -a && source .env && set +a && pnpm --filter @marketpulse/outcome-tracker test
```

Expected: all tests pass (14 + 9 + 4 + 1 = 28 total).

- [ ] **11.3 Smoke-run the resolver against dev DB**

```bash
set -a && source .env && set +a && pnpm --filter @marketpulse/api exec tsx src/jobs/resolve-outcomes.ts
```

Expected: prints `[resolve-outcomes] attempted=... resolved=... failed=... bucketsRecomputed=...`. Most insights from Plan 02 have `priceAtPrediction = 0` (price feed not wired until Plan 06), so they will resolve-as-halted (resolved=true, hit=null). That's the correct behavior — they get out of the queue without polluting calibration.

- [ ] **11.4 git status (read-only)**

```bash
git status --short packages/outcome-tracker apps/api docs
```

Expected: lists new files in `packages/outcome-tracker/`, modifications to `apps/api/`, the `docs/DEPLOY.md` edit. **No commits.**

---

## Self-Review

**Spec coverage (§7A + §7B):**
- §7A `resolve-outcomes` job 15-min schedule → Tasks 6 + 9 ✓
- §7A trading-day math: deferred to plan 02's `horizon.ts` (already used at predict time); resolver only fetches at the stored `horizon_ends_at` ✓
- §7A flat-band threshold 0.3% → Task 3 (`FLAT_THRESHOLD_PCT`) ✓
- §7A halted-asset edge case → Task 6 (`resolution_source = 'halted'` when `price_at_prediction <= 0`) ✓
- §7A "unclear" prediction hits when realized is "flat" → Task 3 (`isHit`) ✓
- §7B Beta(2,2)-prior smoothing → Task 4 (`computeCorrection`) ✓
- §7B 90-day window, max 200 rows → Task 4 constants ✓
- §7B clamp 0.4–1.4 → Task 4 ✓
- §7B brier score → Task 4 ✓
- §7B trigger-after-resolve → Task 6 (`bucketsToRecompute` set, recomputed at end of run) ✓

**Type consistency:** `Direction`/`Horizon`/`AssetClass` are local to `outcome-tracker/types.ts` (separate from `prediction-engine/types.ts`); the two module's enums are wire-compatible (same string literals) so no cross-package type imports needed. `bucketKey` format is identical across both packages (`{category}:{assetClass}:{horizon}:{model}`).

**Placeholder scan:** none. The Task 9 `resolve-outcomes/manual` and `verifyQstashSignature` references depend on the existing API jobs file's helper names — the implementer is told to read the file first and use the EXACT existing helpers. That's not a placeholder; it's necessary discovery.

**Out-of-scope deferrals:**
- NSE bhavcopy price source (`price-fetch.ts` has a TODO comment) — wired in Plan 04.
- Drift alarms (7d vs 30d divergence, brier > 0.30) — wired in Plan 09's admin pages.
- `priceAtPrediction` won't be useful until Plan 06 lights the realtime feed; until then most outcomes resolve as `halted`.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-02-plan-03-outcome-tracker.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per phase, two-stage review.
2. **Inline Execution** — batched in this session.

Which approach?
