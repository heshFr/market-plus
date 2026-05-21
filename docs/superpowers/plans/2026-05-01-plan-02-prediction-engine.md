# Plan 02 — Prediction Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use `- [ ]` checkboxes.

**Goal:** Build `packages/prediction-engine` — a two-path AI pipeline that classifies events (fast Groq) and reasons over market-moving ones (deep Claude Opus + retrieval + macro context + calibration). Hook into existing GDELT ingestion so every new event gets analyzed.

**Architecture:** Single public entry `predictionEngine.process(eventId)`. Internally: Stage F1 pre-filter → F2 classifier (Groq) → fan-out → D1 retrieval (Postgres) → D2 macro snapshot → D3 reasoner (Claude Opus extended-thinking) → D4 calibrator (Beta-prior smoothing) → D5 persist (insights + prediction_chains + outcomes). Synchronous; ingestion calls `process()` per event. Redis Streams workers added in Plan 04 when ingestion goes async.

**Tech stack:** TypeScript ESM, Drizzle ORM, `@anthropic-ai/sdk` ^0.52, `groq-sdk` ^1.1, vitest 2.1, postgres.js. Reuses `packages/ai`'s clients + model IDs.

---

## Plan-wide rules

1. **No `git commit`.** No commits anywhere — user enforces no commits until launch.
2. Tests via vitest (new dep on `packages/prediction-engine`). Mocked AI clients in unit tests; one optional integration test gated by `RUN_LIVE_AI=1`.
3. Cost guardrails: every Anthropic / Groq call goes through `packages/ai`'s `getAnthropicClient` / `getGroqClient` so timeouts and retries stay centralized.
4. Confidence floor: if calibrated < 0.3, direction → `"unclear"`. Forbidden words guard preserved (`buy`, `sell`, `invest in`, `recommend`).
5. Plan 01's 11 tables are live in dev DB; this plan WRITES to `event_classifications`, `prediction_chains`, `insights`, `outcomes`, reads from `events`, `assets`, `model_calibration`, `nse_trading_calendar`. RLS service-role bypass via `DATABASE_URL` (already used).

---

## File structure

```
packages/prediction-engine/
  package.json                                NEW
  tsconfig.json                               NEW
  vitest.config.ts                            NEW
  src/
    index.ts                                  NEW   public exports
    types.ts                                  NEW   InsightInput/Output, MacroSnapshot, ClassifierOutput, etc.
    process.ts                                NEW   orchestrator (the public predictionEngine.process)
    pre-filter.ts                             NEW   F1
    classifier.ts                             NEW   F2 (Groq)
    retrieval.ts                              NEW   D1
    macro.ts                                  NEW   D2
    reasoner.ts                               NEW   D3 (Claude Opus)
    calibrator.ts                             NEW   D4 (pure math)
    persist.ts                                NEW   D5 (DB writes)
    horizon.ts                                NEW   horizon → resolution-date arithmetic (uses nse_trading_calendar)
    prompts/
      classifier.ts                           NEW   F2 system prompt + 6 worked examples
      reasoner.ts                             NEW   D3 system prompt extension
    __tests__/
      pre-filter.test.ts                      NEW
      classifier.test.ts                      NEW   mocked Groq
      retrieval.test.ts                       NEW   uses dev DB
      macro.test.ts                           NEW   uses dev DB
      reasoner.test.ts                        NEW   mocked Anthropic
      calibrator.test.ts                      NEW   pure unit
      horizon.test.ts                         NEW   pure unit + dev DB
      persist.test.ts                         NEW   uses dev DB
      process.test.ts                         NEW   end-to-end with all stages mocked except DB
      live.integration.test.ts                NEW   gated RUN_LIVE_AI=1, real Groq + Anthropic

apps/api/src/
  jobs/ingest-gdelt.ts                        MOD   call predictionEngine.process(event.id) after each insert
  trpc/routers/predictions.ts                 NEW   one mutation: triggerProcessForEvent(eventId)
  trpc/router.ts                              MOD   register predictions router

apps/api/package.json                         MOD   add @marketpulse/prediction-engine workspace dep
```

---

## Task 1 — Bootstrap `packages/prediction-engine`

**Files:**
- Create: `packages/prediction-engine/package.json`
- Create: `packages/prediction-engine/tsconfig.json`
- Create: `packages/prediction-engine/vitest.config.ts`

- [ ] **1.1 `package.json`**

```json
{
  "name": "@marketpulse/prediction-engine",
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
    "@marketpulse/ai": "workspace:*",
    "@marketpulse/db": "workspace:*",
    "@marketpulse/shared": "workspace:*",
    "@anthropic-ai/sdk": "^0.52.0",
    "drizzle-orm": "^0.39.0",
    "groq-sdk": "^1.1.2",
    "postgres": "^3.4.5"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "typescript": "^5.7.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **1.2 `tsconfig.json`** — copy `packages/db/tsconfig.json` style:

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

- [ ] **1.3 `vitest.config.ts`**:

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
    exclude: ["**/live.integration.test.ts"],
    testTimeout: 10_000,
    setupFiles: [],
  },
});
```

- [ ] **1.4 Install + type-check empty package**

```bash
pnpm install
pnpm --filter @marketpulse/prediction-engine exec tsc --noEmit
```

Expected: pnpm reports new package added; tsc has no files to check yet, exits 0.

---

## Task 2 — `types.ts`: shared shapes

**Files:**
- Create: `packages/prediction-engine/src/types.ts`

- [ ] **2.1 Write the file:**

```typescript
export type Direction = "up" | "down" | "unclear";
export type Horizon = "intraday" | "short" | "medium" | "long";
export type ConfidenceLevel = "high" | "medium" | "low";
export type Urgency = "breaking" | "hot" | "normal";
export type AssetClass = "equity" | "index" | "fx" | "commodity";
export type EventCategory =
  | "geopolitical" | "earnings" | "macro" | "corp_action"
  | "regulatory" | "commodity" | "currency" | "noise";

export interface ClassifierOutput {
  is_market_moving: boolean;
  urgency: Urgency;
  category: EventCategory;
  implied_assets: string[];      // INDIA universe symbols
  implied_asset_class: AssetClass | null;
  confidence: number;            // 0..1
}

export interface MacroSnapshot {
  nifty50: number | null;
  bankNifty: number | null;
  indiaVix: number | null;
  inrUsd: number | null;
  brent: number | null;
  goldXau: number | null;
  rbiRepo: number | null;
  gsec10y: number | null;
  asOf: Date;
}

export interface PrecedentMatch {
  eventId: string;
  eventTitle: string;
  predictedDirection: Direction;
  realizedDirection: Direction | null;
  hit: boolean | null;
  returnPct: number | null;
  daysAgo: number;
}

export interface ReasonerOutput {
  direction: Direction;
  time_horizon: Horizon;
  raw_confidence: number;        // 0..1, pre-calibration
  explanation_beginner: string;
  explanation_expert: string;
  invalidation_conditions: string;
  historical_precedent: string;
  causal_chain: string[];
  precedent_support: string;
  second_order: { symbol: string; direction: Direction; reason: string }[];
}

export interface PersistedInsight {
  insightId: string;
  outcomeId: string;
  predictionChainId: string;
  calibratedConfidence: number;
  calibrationBucketKey: string;
  modelUsed: string;
  totalLatencyMs: number;
  totalCostUsd: number;
}

export interface ProcessResult {
  eventId: string;
  classified: boolean;
  classification: ClassifierOutput | null;
  insights: PersistedInsight[];
  totalLatencyMs: number;
}

export const FORBIDDEN_WORDS = ["buy", "sell", "invest in", "recommend"] as const;
```

- [ ] **2.2 type-check:** `pnpm --filter @marketpulse/prediction-engine exec tsc --noEmit` → 0 errors.

---

## Task 3 — Stage F1 pre-filter

**Files:**
- Create: `packages/prediction-engine/src/pre-filter.ts`
- Create: `packages/prediction-engine/src/__tests__/pre-filter.test.ts`

- [ ] **3.1 Write `pre-filter.ts`:**

```typescript
import type { events } from "@marketpulse/db/schema";

type EventRow = typeof events.$inferSelect;

export interface PreFilterResult {
  pass: boolean;
  reason: string | null;   // "ok" | "low_severity" | "non_english" | "duplicate"
}

const SEVERITY_FLOOR: Record<string, number> = { low: 0.2, medium: 0.5, high: 0.8, critical: 1.0 };

const ALWAYS_KEEP_CATEGORIES = new Set([
  "geopolitical", "regulatory", "macro", "monetary", "india", "energy",
]);

export function preFilter(event: EventRow): PreFilterResult {
  // Severity floor: reject low-severity unless category is in always-keep set.
  const sevScore = SEVERITY_FLOOR[event.severity ?? "medium"] ?? 0.5;
  const cats = new Set(event.categories ?? []);
  const hasKeepCat = [...cats].some((c) => ALWAYS_KEEP_CATEGORIES.has(c));
  if (sevScore < 0.3 && !hasKeepCat) {
    return { pass: false, reason: "low_severity" };
  }

  // Non-English skip (we cannot reliably extract entities yet).
  const language = (event.rawPayload as { language?: string } | null)?.language;
  if (language && language !== "English" && language !== "english" && language !== "en") {
    return { pass: false, reason: "non_english" };
  }

  return { pass: true, reason: "ok" };
}
```

- [ ] **3.2 Write `__tests__/pre-filter.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { preFilter } from "../pre-filter";

function ev(over: Partial<{ severity: string; categories: string[]; rawPayload: unknown }> = {}) {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    source: "test",
    sourceId: null,
    title: "t",
    summary: null,
    url: null,
    regions: [],
    categories: over.categories ?? [],
    severity: over.severity ?? "medium",
    rawPayload: over.rawPayload ?? null,
    occurredAt: new Date(),
    detectedAt: new Date(),
    processedAt: null,
    classifiedAt: null,
    deepAnalyzedAt: null,
    ingestionLagMs: null,
    isScheduled: false,
    parentEventId: null,
  } as Parameters<typeof preFilter>[0];
}

describe("preFilter", () => {
  it("rejects low severity with no keep categories", () => {
    const r = preFilter(ev({ severity: "low", categories: ["entertainment"] }));
    expect(r).toEqual({ pass: false, reason: "low_severity" });
  });

  it("keeps low severity when category is in always-keep set", () => {
    expect(preFilter(ev({ severity: "low", categories: ["regulatory"] })).pass).toBe(true);
  });

  it("rejects non-english", () => {
    const r = preFilter(ev({ rawPayload: { language: "Spanish" } }));
    expect(r.pass).toBe(false);
    expect(r.reason).toBe("non_english");
  });

  it("passes a normal high-severity macro event", () => {
    expect(preFilter(ev({ severity: "high", categories: ["macro"] })).pass).toBe(true);
  });
});
```

- [ ] **3.3 Run test:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/pre-filter.test.ts` → 4 pass.

---

## Task 4 — Stage F2 classifier prompt

**Files:**
- Create: `packages/prediction-engine/src/prompts/classifier.ts`

- [ ] **4.1 Write the prompt file:**

```typescript
export const CLASSIFIER_SYSTEM_PROMPT = `You classify breaking events for an India-focused markets app. Return STRICT JSON only.

Output shape:
{
  "is_market_moving": boolean,
  "urgency": "breaking" | "hot" | "normal",
  "category": "geopolitical" | "earnings" | "macro" | "corp_action" | "regulatory" | "commodity" | "currency" | "noise",
  "implied_assets": [SYMBOL, ...],
  "implied_asset_class": "equity" | "index" | "fx" | "commodity" | null,
  "confidence": 0.0-1.0
}

Rules:
- Only Indian symbols allowed in implied_assets (NSE/BSE-listed equities, Indian indices, INR pairs, MCX commodities, plus INRUSD, BRENT, WTI, XAU, MCXGOLD as macros that affect India).
- "breaking" = unanticipated, in-progress, will move price within hours.
- "hot" = significant, market hours, will move price within a day.
- "normal" = relevant but already priced in or longer-horizon.
- "noise" category → set is_market_moving=false.
- If unsure of any field, lower confidence; do NOT invent symbols.

Worked examples:
1) "USA strikes Iran tanker in Strait of Hormuz" →
   {"is_market_moving":true,"urgency":"breaking","category":"geopolitical","implied_assets":["BRENT","ONGC","RELIANCE","BPCL","INDIGO"],"implied_asset_class":"commodity","confidence":0.9}
2) "RBI cuts repo rate by 25bps" →
   {"is_market_moving":true,"urgency":"hot","category":"macro","implied_assets":["BANKNIFTY","HDFCBANK","ICICIBANK","SBIN","NIFTY50"],"implied_asset_class":"index","confidence":0.85}
3) "US imposes 25% tariff on Indian IT services" →
   {"is_market_moving":true,"urgency":"hot","category":"regulatory","implied_assets":["NIFTYIT","TCS","INFY","WIPRO","HCLTECH"],"implied_asset_class":"equity","confidence":0.88}
4) "OPEC+ announces 1mbpd production cut" →
   {"is_market_moving":true,"urgency":"hot","category":"commodity","implied_assets":["BRENT","WTI","ONGC","INDIGO","RELIANCE"],"implied_asset_class":"commodity","confidence":0.82}
5) "INR falls to 86/USD on Fed hawkish stance" →
   {"is_market_moving":true,"urgency":"hot","category":"currency","implied_assets":["INRUSD","TCS","INFY","WIPRO"],"implied_asset_class":"fx","confidence":0.78}
6) "Bollywood actor announces wedding" →
   {"is_market_moving":false,"urgency":"normal","category":"noise","implied_assets":[],"implied_asset_class":null,"confidence":0.95}

Return ONLY the JSON object, no prose.`;

export function buildClassifierUserMessage(input: {
  title: string;
  summary: string | null;
  categories: string[];
  regions: string[];
}): string {
  return [
    `Title: ${input.title}`,
    `Summary: ${input.summary ?? "(no summary)"}`,
    `Source categories: ${input.categories.join(", ") || "none"}`,
    `Regions: ${input.regions.join(", ") || "global"}`,
  ].join("\n");
}
```

---

## Task 5 — Stage F2 classifier (Groq)

**Files:**
- Create: `packages/prediction-engine/src/classifier.ts`
- Create: `packages/prediction-engine/src/__tests__/classifier.test.ts`

- [ ] **5.1 Write `classifier.ts`:**

```typescript
import { getGroqClient, MODELS } from "@marketpulse/ai";
import type { ClassifierOutput, EventCategory, AssetClass, Urgency } from "./types";
import { CLASSIFIER_SYSTEM_PROMPT, buildClassifierUserMessage } from "./prompts/classifier";

const VALID_URGENCY = new Set<Urgency>(["breaking", "hot", "normal"]);
const VALID_CAT = new Set<EventCategory>([
  "geopolitical","earnings","macro","corp_action","regulatory","commodity","currency","noise",
]);
const VALID_CLASS = new Set<AssetClass>(["equity","index","fx","commodity"]);

export interface ClassifierInput {
  title: string;
  summary: string | null;
  categories: string[];
  regions: string[];
}

export interface ClassifierResult {
  output: ClassifierOutput;
  modelUsed: string;
  latencyMs: number;
}

function extractJson(raw: string): string {
  const fence = raw.match(/```(?:json)?\s*([\s\S]+?)\s*```/);
  if (fence?.[1]) return fence[1].trim();
  const a = raw.indexOf("{");
  const b = raw.lastIndexOf("}");
  return a >= 0 && b > a ? raw.slice(a, b + 1) : raw.trim();
}

function validate(parsed: unknown): ClassifierOutput {
  if (!parsed || typeof parsed !== "object") throw new Error("classifier: non-object");
  const p = parsed as Record<string, unknown>;
  const urgency = String(p.urgency ?? "").toLowerCase() as Urgency;
  const category = String(p.category ?? "").toLowerCase() as EventCategory;
  const assetClassRaw = p.implied_asset_class;
  const assetClass = assetClassRaw === null || assetClassRaw === "null" || assetClassRaw === ""
    ? null
    : (String(assetClassRaw).toLowerCase() as AssetClass);
  if (!VALID_URGENCY.has(urgency)) throw new Error(`classifier: bad urgency ${urgency}`);
  if (!VALID_CAT.has(category)) throw new Error(`classifier: bad category ${category}`);
  if (assetClass !== null && !VALID_CLASS.has(assetClass)) throw new Error(`classifier: bad asset_class ${assetClass}`);
  const assets = Array.isArray(p.implied_assets) ? (p.implied_assets as unknown[]).map(String) : [];
  const conf = Math.max(0, Math.min(1, Number(p.confidence ?? 0)));
  if (!isFinite(conf)) throw new Error("classifier: bad confidence");
  return {
    is_market_moving: Boolean(p.is_market_moving),
    urgency,
    category,
    implied_assets: assets,
    implied_asset_class: assetClass,
    confidence: conf,
  };
}

export async function classifyEvent(input: ClassifierInput): Promise<ClassifierResult> {
  const groq = getGroqClient();
  const start = Date.now();
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const completion = await groq.chat.completions.create({
        model: MODELS.groqPrimary,
        messages: [
          { role: "system", content: CLASSIFIER_SYSTEM_PROMPT },
          { role: "user", content: buildClassifierUserMessage(input) },
        ],
        temperature: attempt === 1 ? 0.2 : 0,
        max_tokens: 400,
        response_format: { type: "json_object" },
      });
      const text = completion.choices[0]?.message?.content ?? "";
      const output = validate(JSON.parse(extractJson(text)));
      return { output, modelUsed: MODELS.groqPrimary, latencyMs: Date.now() - start };
    } catch (e) {
      lastErr = e;
    }
  }
  // Fail-open per spec §3 (treat as market-moving normal urgency, route to deep path).
  return {
    output: {
      is_market_moving: true,
      urgency: "normal",
      category: "noise",
      implied_assets: [],
      implied_asset_class: null,
      confidence: 0.3,
    },
    modelUsed: `${MODELS.groqPrimary} (fail-open: ${lastErr instanceof Error ? lastErr.message : "unknown"})`,
    latencyMs: Date.now() - start,
  };
}
```

- [ ] **5.2 Write `__tests__/classifier.test.ts`:**

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@marketpulse/ai", async () => {
  const actual = await vi.importActual<typeof import("@marketpulse/ai")>("@marketpulse/ai");
  return {
    ...actual,
    getGroqClient: vi.fn(),
  };
});

import { getGroqClient, MODELS } from "@marketpulse/ai";
import { classifyEvent } from "../classifier";

const makeMock = (content: string) => ({
  chat: { completions: { create: vi.fn().mockResolvedValue({ choices: [{ message: { content } }] }) } },
});

beforeEach(() => vi.clearAllMocks());

describe("classifyEvent", () => {
  it("parses well-formed JSON", async () => {
    (getGroqClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(makeMock(JSON.stringify({
      is_market_moving: true, urgency: "breaking", category: "geopolitical",
      implied_assets: ["BRENT", "ONGC"], implied_asset_class: "commodity", confidence: 0.9,
    })));
    const r = await classifyEvent({ title: "t", summary: null, categories: [], regions: [] });
    expect(r.output.urgency).toBe("breaking");
    expect(r.output.implied_assets).toEqual(["BRENT", "ONGC"]);
    expect(r.modelUsed).toBe(MODELS.groqPrimary);
  });

  it("strips code fences", async () => {
    (getGroqClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(makeMock(
      "```json\n" + JSON.stringify({
        is_market_moving: false, urgency: "normal", category: "noise",
        implied_assets: [], implied_asset_class: null, confidence: 0.95,
      }) + "\n```"
    ));
    const r = await classifyEvent({ title: "t", summary: null, categories: [], regions: [] });
    expect(r.output.is_market_moving).toBe(false);
  });

  it("retries on bad JSON then fails open", async () => {
    const create = vi.fn().mockResolvedValue({ choices: [{ message: { content: "not json" } }] });
    (getGroqClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ chat: { completions: { create } } });
    const r = await classifyEvent({ title: "t", summary: null, categories: [], regions: [] });
    expect(create).toHaveBeenCalledTimes(2);
    expect(r.output.is_market_moving).toBe(true);
    expect(r.output.urgency).toBe("normal");
    expect(r.modelUsed).toContain("fail-open");
  });
});
```

- [ ] **5.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/classifier.test.ts` → 3 pass.

---

## Task 6 — Stage D1 retrieval

**Files:**
- Create: `packages/prediction-engine/src/retrieval.ts`
- Create: `packages/prediction-engine/src/__tests__/retrieval.test.ts`

- [ ] **6.1 Write `retrieval.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { PrecedentMatch, Direction, EventCategory, AssetClass, Horizon } from "./types";

export interface RetrievalQuery {
  category: EventCategory;
  assetClass: AssetClass;
  horizon: Horizon;
  excludeEventId: string;          // never include the event we're predicting against
  limit?: number;
  windowDays?: number;
}

interface Row {
  event_id: string;
  event_title: string;
  predicted_direction: string;
  realized_direction: string | null;
  hit: boolean | null;
  return_pct: string | null;
  resolved_at: Date | null;
  created_at: Date;
}

export async function retrievePrecedents(q: RetrievalQuery): Promise<PrecedentMatch[]> {
  const limit = q.limit ?? 5;
  const windowDays = q.windowDays ?? 90;
  // Filter on (category, asset_class, horizon) match; outcomes resolved within window.
  const rows = (await db.execute(sql`
    SELECT e.id AS event_id,
           e.title AS event_title,
           i.direction AS predicted_direction,
           o.realized_direction,
           o.hit,
           o.return_pct,
           o.resolved_at,
           i.created_at
    FROM insights i
    JOIN events e ON e.id = i.triggering_event_id
    LEFT JOIN outcomes o ON o.insight_id = i.id
    WHERE i.asset_class = ${q.assetClass}
      AND i.time_horizon = ${q.horizon}
      AND ${q.category} = ANY(e.categories)
      AND e.id <> ${q.excludeEventId}
      AND i.created_at >= NOW() - (${windowDays} || ' days')::interval
      AND o.resolved_at IS NOT NULL
    ORDER BY i.created_at DESC
    LIMIT ${limit};
  `)) as unknown as Row[];

  const now = Date.now();
  return rows.map((r): PrecedentMatch => ({
    eventId: r.event_id,
    eventTitle: r.event_title,
    predictedDirection: (r.predicted_direction ?? "unclear") as Direction,
    realizedDirection: r.realized_direction as Direction | null,
    hit: r.hit,
    returnPct: r.return_pct ? Number(r.return_pct) : null,
    daysAgo: Math.round((now - new Date(r.created_at).getTime()) / 86400_000),
  }));
}
```

- [ ] **6.2 Write `__tests__/retrieval.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { retrievePrecedents } from "../retrieval";

const live = !!process.env.DATABASE_URL;
const d = live ? describe : describe.skip;

d("retrievePrecedents (live DB)", () => {
  it("returns empty array when no matching precedents exist", async () => {
    const r = await retrievePrecedents({
      category: "noise",                       // unlikely to match
      assetClass: "equity",
      horizon: "intraday",
      excludeEventId: "00000000-0000-0000-0000-000000000000",
      limit: 5,
    });
    expect(Array.isArray(r)).toBe(true);
    // No assertion on count — just that the query runs and returns shape-correct rows
    for (const p of r) {
      expect(typeof p.eventId).toBe("string");
      expect(typeof p.daysAgo).toBe("number");
    }
  });

  it("respects limit", async () => {
    const r = await retrievePrecedents({
      category: "macro", assetClass: "equity", horizon: "short",
      excludeEventId: "00000000-0000-0000-0000-000000000000",
      limit: 2,
    });
    expect(r.length).toBeLessThanOrEqual(2);
  });
});
```

- [ ] **6.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/retrieval.test.ts` → 2 pass (or skip if no DATABASE_URL).

---

## Task 7 — Stage D2 macro snapshot

**Files:**
- Create: `packages/prediction-engine/src/macro.ts`
- Create: `packages/prediction-engine/src/__tests__/macro.test.ts`

- [ ] **7.1 Write `macro.ts`:**

The dev DB has a `prices` / `asset_prices` table from earlier migrations. Use latest tick per symbol.

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { MacroSnapshot } from "./types";

const SYMBOLS = ["NIFTY50", "BANKNIFTY", "INDIAVIX", "INRUSD", "BRENT", "XAU"] as const;

interface Row { symbol: string; price: string | null; ts: Date | null; }

export async function macroSnapshot(): Promise<MacroSnapshot> {
  const rows = (await db.execute(sql`
    SELECT DISTINCT ON (symbol) symbol, price::text AS price, timestamp AS ts
    FROM asset_prices
    WHERE symbol = ANY(${SYMBOLS as unknown as string[]})
    ORDER BY symbol, timestamp DESC;
  `)) as unknown as Row[];

  const map: Record<string, number | null> = {};
  for (const s of SYMBOLS) map[s] = null;
  for (const r of rows) map[r.symbol] = r.price !== null ? Number(r.price) : null;

  return {
    nifty50: map.NIFTY50,
    bankNifty: map.BANKNIFTY,
    indiaVix: map.INDIAVIX,
    inrUsd: map.INRUSD,
    brent: map.BRENT,
    goldXau: map.XAU,
    rbiRepo: null,         // wired in Plan 04 ingestion expansion (FRED adapter)
    gsec10y: null,         // same
    asOf: new Date(),
  };
}
```

- [ ] **7.2 Write `__tests__/macro.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { macroSnapshot } from "../macro";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("macroSnapshot (live DB)", () => {
  it("returns a typed snapshot with all keys", async () => {
    const m = await macroSnapshot();
    expect(m).toHaveProperty("nifty50");
    expect(m).toHaveProperty("bankNifty");
    expect(m).toHaveProperty("inrUsd");
    expect(m.asOf).toBeInstanceOf(Date);
    // Values can be null until prices are seeded; just verify type.
    for (const k of ["nifty50","bankNifty","indiaVix","inrUsd","brent","goldXau","rbiRepo","gsec10y"] as const) {
      const v = m[k];
      expect(v === null || typeof v === "number").toBe(true);
    }
  });
});
```

- [ ] **7.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/macro.test.ts` → 1 pass.

---

## Task 8 — Stage D3 reasoner prompt

**Files:**
- Create: `packages/prediction-engine/src/prompts/reasoner.ts`

- [ ] **8.1 Write the prompt:**

```typescript
import type { MacroSnapshot, PrecedentMatch } from "../types";

export const REASONER_SYSTEM_PROMPT = `You are an expert global markets analyst speaking plain English to beginners and technical English to experts. You explain WHY markets move because of events, conditioned on historical precedents and current macro state.

Return STRICT JSON with this exact shape — NO prose outside JSON:

{
  "direction": "up" | "down" | "unclear",
  "time_horizon": "intraday" | "short" | "medium" | "long",
  "raw_confidence": 0.0-1.0,
  "explanation_beginner": "2-3 sentences, jargon-free. Teach ONE concept. End with the connection between event and asset.",
  "explanation_expert": "Technical reasoning. Indicators, flow, macro linkages.",
  "invalidation_conditions": "One sentence: what would prove this wrong?",
  "historical_precedent": "One concrete prior example or 'No strong precedent'.",
  "causal_chain": ["step 1", "step 2", "step 3"],
  "precedent_support": "One sentence describing how the precedents support or refute the direction.",
  "second_order": [{"symbol": "X", "direction": "up"|"down"|"unclear", "reason": "..."}]
}

REASONING STEPS (use extended thinking):
1) Identify the causal chain: event → primary market move → affected asset.
2) Check the 5 precedents: do they support or refute that chain?
3) Check macro state for amplifiers/dampeners (high VIX = volatile reaction; weak INR = export tailwind).
4) State direction + horizon + invalidation. raw_confidence MUST be conditioned on precedent hit-rate; if precedents are 4/5 in your direction, your confidence ceiling is ~0.85, not 0.99.

RULES:
- NEVER use these words: "buy", "sell", "invest in", "recommend".
- Use "watching", "could move", "historically associated with", "tends to".
- explanation_beginner avoid: hedge, derivative, basis, beta, drawdown, leverage, yield curve (unless parenthetically defined).
- If raw_confidence < 0.3, set direction = "unclear".
- Never invent historical precedents not supported by the provided list.`;

export function buildReasonerUserMessage(input: {
  eventTitle: string;
  eventSummary: string | null;
  category: string;
  symbol: string;
  assetName: string;
  assetClass: string;
  precedents: PrecedentMatch[];
  macro: MacroSnapshot;
}): string {
  const precedentLines = input.precedents.length
    ? input.precedents.map((p, i) =>
        `${i + 1}. "${p.eventTitle}" → predicted ${p.predictedDirection}, realized ${p.realizedDirection ?? "n/a"}, hit=${p.hit}, return=${p.returnPct ?? "n/a"}%, ${p.daysAgo}d ago`
      ).join("\n")
    : "(none)";
  const m = input.macro;
  return [
    `EVENT`,
    `Title: ${input.eventTitle}`,
    `Summary: ${input.eventSummary ?? "(no summary)"}`,
    `Category: ${input.category}`,
    ``,
    `ASSET`,
    `${input.symbol} (${input.assetName}, ${input.assetClass})`,
    ``,
    `PRECEDENTS (last 90 days, same category × asset_class × horizon)`,
    precedentLines,
    ``,
    `MACRO SNAPSHOT (asOf ${m.asOf.toISOString()})`,
    `Nifty50=${m.nifty50}, BankNifty=${m.bankNifty}, IndiaVIX=${m.indiaVix}, INR/USD=${m.inrUsd}, Brent=${m.brent}, GoldXAU=${m.goldXau}, RBI repo=${m.rbiRepo}, 10y G-sec=${m.gsec10y}`,
  ].join("\n");
}
```

---

## Task 9 — Stage D3 reasoner (Claude Opus extended thinking)

**Files:**
- Create: `packages/prediction-engine/src/reasoner.ts`
- Create: `packages/prediction-engine/src/__tests__/reasoner.test.ts`

- [ ] **9.1 Write `reasoner.ts`:**

```typescript
import { getAnthropicClient, MODELS } from "@marketpulse/ai";
import type { ReasonerOutput, Direction, Horizon, MacroSnapshot, PrecedentMatch } from "./types";
import { FORBIDDEN_WORDS } from "./types";
import { REASONER_SYSTEM_PROMPT, buildReasonerUserMessage } from "./prompts/reasoner";

const VALID_DIRECTION = new Set<Direction>(["up", "down", "unclear"]);
const VALID_HORIZON = new Set<Horizon>(["intraday", "short", "medium", "long"]);

export interface ReasonerInput {
  eventTitle: string;
  eventSummary: string | null;
  category: string;
  symbol: string;
  assetName: string;
  assetClass: string;
  precedents: PrecedentMatch[];
  macro: MacroSnapshot;
}

export interface ReasonerResult {
  output: ReasonerOutput;
  modelUsed: string;
  latencyMs: number;
  costUsd: number;
  degraded: boolean;
}

function extractJson(raw: string): string {
  const fence = raw.match(/```(?:json)?\s*([\s\S]+?)\s*```/);
  if (fence?.[1]) return fence[1].trim();
  const a = raw.indexOf("{");
  const b = raw.lastIndexOf("}");
  return a >= 0 && b > a ? raw.slice(a, b + 1) : raw.trim();
}

function checkForbidden(text: string): void {
  const low = text.toLowerCase();
  for (const w of FORBIDDEN_WORDS) {
    if (low.includes(w)) throw new Error(`forbidden word: ${w}`);
  }
}

function validate(parsed: unknown): ReasonerOutput {
  if (!parsed || typeof parsed !== "object") throw new Error("reasoner: non-object");
  const p = parsed as Record<string, unknown>;
  const direction = String(p.direction ?? "").toLowerCase() as Direction;
  const horizon = String(p.time_horizon ?? "").toLowerCase() as Horizon;
  if (!VALID_DIRECTION.has(direction)) throw new Error(`reasoner: bad direction ${direction}`);
  if (!VALID_HORIZON.has(horizon)) throw new Error(`reasoner: bad horizon ${horizon}`);
  const raw_confidence = Math.max(0, Math.min(1, Number(p.raw_confidence ?? 0)));
  const eb = String(p.explanation_beginner ?? "").trim();
  const ee = String(p.explanation_expert ?? "").trim();
  if (!eb || !ee) throw new Error("reasoner: missing explanation");
  checkForbidden(eb);
  const causal = Array.isArray(p.causal_chain) ? (p.causal_chain as unknown[]).map(String) : [];
  const second = Array.isArray(p.second_order)
    ? (p.second_order as unknown[]).map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        const dir = String(o.direction ?? "unclear").toLowerCase() as Direction;
        return {
          symbol: String(o.symbol ?? ""),
          direction: VALID_DIRECTION.has(dir) ? dir : "unclear",
          reason: String(o.reason ?? ""),
        };
      }).filter((s) => s.symbol)
    : [];
  return {
    direction: raw_confidence < 0.3 ? "unclear" : direction,
    time_horizon: horizon,
    raw_confidence,
    explanation_beginner: eb,
    explanation_expert: ee,
    invalidation_conditions: String(p.invalidation_conditions ?? "n/a"),
    historical_precedent: String(p.historical_precedent ?? "No strong precedent"),
    causal_chain: causal,
    precedent_support: String(p.precedent_support ?? ""),
    second_order: second,
  };
}

// Claude Opus 4.7 pricing (as of 2026-04): input $15/M, output $75/M, thinking treated as output.
function estimateCost(inputTokens: number, outputTokens: number): number {
  return (inputTokens * 15 + outputTokens * 75) / 1_000_000;
}

export async function reason(input: ReasonerInput): Promise<ReasonerResult> {
  const anthropic = getAnthropicClient();
  const start = Date.now();
  const userMsg = buildReasonerUserMessage(input);

  // First attempt: Opus + extended thinking.
  try {
    const resp = await anthropic.messages.create({
      model: MODELS.anthropicPremium,
      max_tokens: 4000,
      thinking: { type: "enabled", budget_tokens: 2000 },
      system: REASONER_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMsg }],
    });
    const text = resp.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    const output = validate(JSON.parse(extractJson(text)));
    const cost = estimateCost(resp.usage.input_tokens, resp.usage.output_tokens);
    return {
      output, modelUsed: MODELS.anthropicPremium,
      latencyMs: Date.now() - start, costUsd: cost, degraded: false,
    };
  } catch (primaryErr) {
    // Fall back to Haiku without extended thinking.
    try {
      const resp = await anthropic.messages.create({
        model: MODELS.anthropicFallback,
        max_tokens: 1500,
        system: REASONER_SYSTEM_PROMPT,
        messages: [{ role: "user", content: userMsg }],
      });
      const text = resp.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n");
      const output = validate(JSON.parse(extractJson(text)));
      const cost = estimateCost(resp.usage.input_tokens, resp.usage.output_tokens);
      return {
        output,
        modelUsed: `${MODELS.anthropicFallback} (fallback: ${primaryErr instanceof Error ? primaryErr.message.slice(0, 80) : "unknown"})`,
        latencyMs: Date.now() - start, costUsd: cost, degraded: true,
      };
    } catch (fallbackErr) {
      throw new Error(
        `reasoner failed primary (${primaryErr instanceof Error ? primaryErr.message : "?"}) and fallback (${fallbackErr instanceof Error ? fallbackErr.message : "?"})`,
      );
    }
  }
}

// Re-export Anthropic for the type guard above.
import type Anthropic from "@anthropic-ai/sdk";
export type _Anthropic = typeof Anthropic;
```

- [ ] **9.2 Write `__tests__/reasoner.test.ts`:**

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@marketpulse/ai", async () => {
  const actual = await vi.importActual<typeof import("@marketpulse/ai")>("@marketpulse/ai");
  return { ...actual, getAnthropicClient: vi.fn() };
});

import { getAnthropicClient, MODELS } from "@marketpulse/ai";
import { reason } from "../reasoner";

const goodOutput = {
  direction: "up", time_horizon: "short", raw_confidence: 0.7,
  explanation_beginner: "When oil prices rise, oil producers like ONGC tend to earn more per barrel sold.",
  explanation_expert: "Brent +5% historically lifts ONGC realizations; flow data shows FII buying.",
  invalidation_conditions: "If OPEC reverses cut within 48h.",
  historical_precedent: "OPEC cut Mar 2025 saw ONGC +6% in 5 trading days.",
  causal_chain: ["OPEC cut", "Brent up", "ONGC up"],
  precedent_support: "4 of 5 similar geopolitical-crude events resulted in ONGC up.",
  second_order: [{ symbol: "INDIGO", direction: "down", reason: "fuel cost" }],
};

const mockClient = (text: string, usage = { input_tokens: 1000, output_tokens: 500 }) => ({
  messages: { create: vi.fn().mockResolvedValue({ content: [{ type: "text", text }], usage }) },
});

const baseInput = {
  eventTitle: "OPEC announces production cut",
  eventSummary: null,
  category: "commodity",
  symbol: "ONGC",
  assetName: "Oil and Natural Gas Corp",
  assetClass: "equity",
  precedents: [],
  macro: { nifty50:25000,bankNifty:55000,indiaVix:14,inrUsd:85,brent:82,goldXau:2500,rbiRepo:6.5,gsec10y:7.1,asOf:new Date() },
};

beforeEach(() => vi.clearAllMocks());

describe("reason", () => {
  it("returns parsed output on success", async () => {
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockClient(JSON.stringify(goodOutput)));
    const r = await reason(baseInput);
    expect(r.output.direction).toBe("up");
    expect(r.modelUsed).toBe(MODELS.anthropicPremium);
    expect(r.degraded).toBe(false);
    expect(r.costUsd).toBeGreaterThan(0);
  });

  it("flips low-confidence direction to unclear", async () => {
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(
      mockClient(JSON.stringify({ ...goodOutput, raw_confidence: 0.15 }))
    );
    const r = await reason(baseInput);
    expect(r.output.direction).toBe("unclear");
  });

  it("rejects forbidden word in beginner explanation", async () => {
    const create = vi.fn().mockResolvedValue({
      content: [{ type: "text", text: JSON.stringify({ ...goodOutput, explanation_beginner: "You should buy ONGC now." }) }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      messages: { create },
    });
    await expect(reason(baseInput)).rejects.toThrow(/failed primary.*forbidden word.*and fallback/);
  });

  it("falls back to Haiku on primary failure", async () => {
    const create = vi.fn()
      .mockRejectedValueOnce(new Error("opus down"))
      .mockResolvedValueOnce({ content: [{ type: "text", text: JSON.stringify(goodOutput) }], usage: { input_tokens: 100, output_tokens: 50 } });
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ messages: { create } });
    const r = await reason(baseInput);
    expect(r.degraded).toBe(true);
    expect(r.modelUsed).toContain("fallback");
  });
});
```

- [ ] **9.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/reasoner.test.ts` → 4 pass.

---

## Task 10 — Stage D4 calibrator (pure math)

**Files:**
- Create: `packages/prediction-engine/src/calibrator.ts`
- Create: `packages/prediction-engine/src/__tests__/calibrator.test.ts`

- [ ] **10.1 Write `calibrator.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { EventCategory, AssetClass, Horizon } from "./types";

export interface CalibrationInput {
  category: EventCategory;
  assetClass: AssetClass;
  horizon: Horizon;
  model: string;            // e.g. "claude-opus-4-7"
  rawConfidence: number;    // 0..1
}

export interface CalibrationResult {
  bucketKey: string;
  calibratedConfidence: number;
  correctionApplied: number;
  nResolved: number;
  reason: "measured" | "uncertainty_discount" | "missing_bucket";
}

export function bucketKey(c: { category: string; assetClass: string; horizon: string; model: string }): string {
  return `${c.category}:${c.assetClass}:${c.horizon}:${c.model}`;
}

const CLAMP_MIN = 0.05;
const CLAMP_MAX = 0.95;
const N_THRESHOLD = 30;
const UNCERTAINTY_DISCOUNT = 0.7;

interface BucketRow {
  n_resolved: number;
  confidence_correction: number;
}

export async function calibrate(input: CalibrationInput): Promise<CalibrationResult> {
  const key = bucketKey(input);

  const rows = (await db.execute(sql`
    SELECT n_resolved, confidence_correction
    FROM model_calibration
    WHERE bucket_key = ${key}
    LIMIT 1;
  `)) as unknown as BucketRow[];

  const bucket = rows[0];

  if (!bucket) {
    return {
      bucketKey: key,
      calibratedConfidence: clamp(input.rawConfidence * UNCERTAINTY_DISCOUNT),
      correctionApplied: UNCERTAINTY_DISCOUNT,
      nResolved: 0,
      reason: "missing_bucket",
    };
  }

  if (bucket.n_resolved < N_THRESHOLD) {
    return {
      bucketKey: key,
      calibratedConfidence: clamp(input.rawConfidence * UNCERTAINTY_DISCOUNT),
      correctionApplied: UNCERTAINTY_DISCOUNT,
      nResolved: bucket.n_resolved,
      reason: "uncertainty_discount",
    };
  }

  return {
    bucketKey: key,
    calibratedConfidence: clamp(input.rawConfidence * bucket.confidence_correction),
    correctionApplied: bucket.confidence_correction,
    nResolved: bucket.n_resolved,
    reason: "measured",
  };
}

function clamp(v: number): number {
  return Math.max(CLAMP_MIN, Math.min(CLAMP_MAX, v));
}

// Pure helper exported for unit tests.
export function calibrateSync(rawConfidence: number, bucket: BucketRow | null): {
  calibrated: number; correction: number; reason: CalibrationResult["reason"];
} {
  if (!bucket) return { calibrated: clamp(rawConfidence * UNCERTAINTY_DISCOUNT), correction: UNCERTAINTY_DISCOUNT, reason: "missing_bucket" };
  if (bucket.n_resolved < N_THRESHOLD) return { calibrated: clamp(rawConfidence * UNCERTAINTY_DISCOUNT), correction: UNCERTAINTY_DISCOUNT, reason: "uncertainty_discount" };
  return { calibrated: clamp(rawConfidence * bucket.confidence_correction), correction: bucket.confidence_correction, reason: "measured" };
}
```

- [ ] **10.2 Write `__tests__/calibrator.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { bucketKey, calibrateSync } from "../calibrator";

describe("bucketKey", () => {
  it("produces canonical join", () => {
    expect(bucketKey({ category: "macro", assetClass: "equity", horizon: "short", model: "claude-opus-4-7" }))
      .toBe("macro:equity:short:claude-opus-4-7");
  });
});

describe("calibrateSync", () => {
  it("missing bucket → 0.7 discount, clamped", () => {
    const r = calibrateSync(0.9, null);
    expect(r.reason).toBe("missing_bucket");
    expect(r.correction).toBe(0.7);
    expect(r.calibrated).toBeCloseTo(0.63, 2);
  });

  it("under-threshold bucket → 0.7 discount", () => {
    const r = calibrateSync(0.8, { n_resolved: 20, confidence_correction: 1.4 });
    expect(r.reason).toBe("uncertainty_discount");
    expect(r.calibrated).toBeCloseTo(0.56, 2);
  });

  it("at-threshold bucket → applies correction", () => {
    const r = calibrateSync(0.8, { n_resolved: 30, confidence_correction: 0.5 });
    expect(r.reason).toBe("measured");
    expect(r.calibrated).toBeCloseTo(0.4, 2);
  });

  it("clamps to upper 0.95", () => {
    const r = calibrateSync(1.0, { n_resolved: 100, confidence_correction: 1.4 });
    expect(r.calibrated).toBe(0.95);
  });

  it("clamps to lower 0.05", () => {
    const r = calibrateSync(0.01, { n_resolved: 100, confidence_correction: 0.5 });
    expect(r.calibrated).toBe(0.05);
  });
});
```

- [ ] **10.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/calibrator.test.ts` → 6 pass.

---

## Task 11 — Horizon → resolution-date arithmetic

**Files:**
- Create: `packages/prediction-engine/src/horizon.ts`
- Create: `packages/prediction-engine/src/__tests__/horizon.test.ts`

- [ ] **11.1 Write `horizon.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { Horizon, AssetClass } from "./types";

const HORIZON_TRADING_DAYS: Record<Horizon, number> = {
  intraday: 0,
  short: 5,
  medium: 20,
  long: 90,
};

const CLOSE_HOURS_UTC: Record<AssetClass, number> = {
  equity: 10,        // 15:30 IST = 10:00 UTC
  index: 10,
  fx: 17,            // 22:30 IST ~= 17:00 UTC (proxy: end of NY)
  commodity: 18,     // ICE close ~ 18:00 UTC
};

interface CalDay { trading_date: string; is_holiday: boolean; }

export async function resolveHorizonEnd(args: {
  startUtc: Date;
  horizon: Horizon;
  assetClass: AssetClass;
}): Promise<Date> {
  const { startUtc, horizon, assetClass } = args;
  const tradingDaysToAdd = HORIZON_TRADING_DAYS[horizon];

  // Pull the next 200 calendar days from `startUtc` and walk only non-holiday days for equity/index.
  const fromIso = startUtc.toISOString().slice(0, 10);
  const cal = (await db.execute(sql`
    SELECT trading_date::text, is_holiday
    FROM nse_trading_calendar
    WHERE trading_date >= ${fromIso}::date
    ORDER BY trading_date
    LIMIT 200;
  `)) as unknown as CalDay[];

  const useTradingDays = assetClass === "equity" || assetClass === "index";
  let targetDate: string;

  if (tradingDaysToAdd === 0) {
    // intraday → close of today (or next trading day if today is a holiday for equities/indices)
    if (useTradingDays) {
      const today = cal.find((d) => !d.is_holiday);
      targetDate = today?.trading_date ?? fromIso;
    } else {
      targetDate = fromIso;
    }
  } else if (useTradingDays) {
    // walk trading days
    const non = cal.filter((d) => !d.is_holiday);
    const target = non[tradingDaysToAdd];
    if (!target) throw new Error(`horizon: not enough trading days in calendar from ${fromIso}`);
    targetDate = target.trading_date;
  } else {
    // calendar days for fx / commodity
    const dt = new Date(`${fromIso}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + tradingDaysToAdd);
    targetDate = dt.toISOString().slice(0, 10);
  }

  const closeHourUtc = CLOSE_HOURS_UTC[assetClass];
  return new Date(`${targetDate}T${String(closeHourUtc).padStart(2, "0")}:00:00Z`);
}
```

- [ ] **11.2 Write `__tests__/horizon.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import { resolveHorizonEnd } from "../horizon";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("resolveHorizonEnd (live calendar)", () => {
  it("intraday equity → close of same trading day", async () => {
    const r = await resolveHorizonEnd({
      startUtc: new Date("2026-05-04T08:00:00Z"),
      horizon: "intraday", assetClass: "equity",
    });
    expect(r.toISOString()).toBe("2026-05-04T10:00:00.000Z");
  });

  it("short equity → +5 trading days", async () => {
    const r = await resolveHorizonEnd({
      startUtc: new Date("2026-05-04T08:00:00Z"),
      horizon: "short", assetClass: "equity",
    });
    // 2026-05-04 is Mon (trading). +5 trading days = 2026-05-11 (Mon next week).
    expect(r.toISOString().slice(0, 10)).toBe("2026-05-11");
    expect(r.toISOString().slice(11, 19)).toBe("10:00:00");
  });

  it("short commodity → +5 calendar days", async () => {
    const r = await resolveHorizonEnd({
      startUtc: new Date("2026-05-04T08:00:00Z"),
      horizon: "short", assetClass: "commodity",
    });
    expect(r.toISOString().slice(0, 10)).toBe("2026-05-09");
    expect(r.toISOString().slice(11, 19)).toBe("18:00:00");
  });
});
```

- [ ] **11.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/horizon.test.ts` → 3 pass.

---

## Task 12 — Stage D5 persist

**Files:**
- Create: `packages/prediction-engine/src/persist.ts`
- Create: `packages/prediction-engine/src/__tests__/persist.test.ts`

- [ ] **12.1 Write `persist.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type {
  ReasonerOutput, ClassifierOutput, MacroSnapshot, PrecedentMatch,
  PersistedInsight, AssetClass, Horizon,
} from "./types";

export interface PersistInput {
  eventId: string;
  symbol: string;
  assetClass: AssetClass;
  horizon: Horizon;
  classification: ClassifierOutput;
  reasoner: ReasonerOutput;
  rawConfidence: number;
  calibratedConfidence: number;
  calibrationBucketKey: string;
  modelUsed: string;
  totalLatencyMs: number;
  totalCostUsd: number;
  reasonerLatencyMs: number;
  classifierLatencyMs: number;
  precedents: PrecedentMatch[];
  macro: MacroSnapshot;
  horizonEndsAt: Date;
  priceAtPrediction: number | null;
}

export async function persistInsight(input: PersistInput): Promise<PersistedInsight> {
  const confLevel: "high" | "medium" | "low" =
    input.calibratedConfidence >= 0.7 ? "high"
    : input.calibratedConfidence >= 0.4 ? "medium"
    : "low";

  const stages = [
    { stage: "classifier", model: input.classification ? "groq-llama-3.3-70b" : null, ms: input.classifierLatencyMs },
    { stage: "retrieval", precedentCount: input.precedents.length, ms: 0 },
    { stage: "macro", asOf: input.macro.asOf.toISOString(), ms: 0 },
    { stage: "reasoner", model: input.modelUsed, ms: input.reasonerLatencyMs },
    { stage: "calibrator", bucket: input.calibrationBucketKey, ms: 0 },
  ];

  return db.transaction(async (tx) => {
    const insertedInsight = (await tx.execute(sql`
      INSERT INTO insights (
        symbol, triggering_event_id, direction, time_horizon,
        confidence_level, confidence_score,
        raw_confidence, calibrated_confidence, calibration_bucket_key, asset_class,
        explanation_beginner, explanation_expert,
        invalidation_conditions, historical_precedent,
        model_used, raw_response
      ) VALUES (
        ${input.symbol}, ${input.eventId}, ${input.reasoner.direction}, ${input.horizon},
        ${confLevel}, ${input.calibratedConfidence},
        ${input.rawConfidence}, ${input.calibratedConfidence}, ${input.calibrationBucketKey}, ${input.assetClass},
        ${input.reasoner.explanation_beginner}, ${input.reasoner.explanation_expert},
        ${input.reasoner.invalidation_conditions}, ${input.reasoner.historical_precedent},
        ${input.modelUsed}, ${JSON.stringify({ classifier: input.classification, reasoner: input.reasoner })}::jsonb
      )
      RETURNING id;
    `)) as unknown as { id: string }[];

    const insightId = insertedInsight[0]!.id;

    const insertedChain = (await tx.execute(sql`
      INSERT INTO prediction_chains (insight_id, stages, retrieved_precedents, macro_snapshot, total_latency_ms, total_cost_usd)
      VALUES (
        ${insightId},
        ${JSON.stringify(stages)}::jsonb,
        ${sql.raw(`ARRAY[${input.precedents.map((p) => `'${p.eventId}'`).join(",") || "''"}]::uuid[]`)}::uuid[],
        ${JSON.stringify(input.macro)}::jsonb,
        ${input.totalLatencyMs},
        ${input.totalCostUsd}
      )
      RETURNING id;
    `)) as unknown as { id: string }[];

    const insertedOutcome = (await tx.execute(sql`
      INSERT INTO outcomes (
        insight_id, symbol, predicted_direction, predicted_horizon, horizon_ends_at, price_at_prediction
      ) VALUES (
        ${insightId}, ${input.symbol}, ${input.reasoner.direction}, ${input.horizon},
        ${input.horizonEndsAt.toISOString()}, ${input.priceAtPrediction ?? 0}
      )
      RETURNING id;
    `)) as unknown as { id: string }[];

    return {
      insightId,
      outcomeId: insertedOutcome[0]!.id,
      predictionChainId: insertedChain[0]!.id,
      calibratedConfidence: input.calibratedConfidence,
      calibrationBucketKey: input.calibrationBucketKey,
      modelUsed: input.modelUsed,
      totalLatencyMs: input.totalLatencyMs,
      totalCostUsd: input.totalCostUsd,
    };
  });
}

export async function markEventClassified(eventId: string): Promise<void> {
  await db.execute(sql`
    UPDATE events SET classified_at = NOW() WHERE id = ${eventId};
  `);
}

export async function markEventDeepAnalyzed(eventId: string): Promise<void> {
  await db.execute(sql`
    UPDATE events SET deep_analyzed_at = NOW() WHERE id = ${eventId};
  `);
}

export async function persistClassification(args: {
  eventId: string;
  classification: ClassifierOutput;
  classifierModel: string;
  latencyMs: number;
}): Promise<void> {
  await db.execute(sql`
    INSERT INTO event_classifications (
      event_id, is_market_moving, classifier_confidence,
      implied_assets, implied_asset_class, urgency, classifier_model, latency_ms
    ) VALUES (
      ${args.eventId}, ${args.classification.is_market_moving}, ${args.classification.confidence},
      ${sql.raw(`ARRAY[${args.classification.implied_assets.map((a) => `'${a.replace(/'/g, "''")}'`).join(",") || "''"}]::text[]`)}::text[],
      ${args.classification.implied_asset_class}, ${args.classification.urgency},
      ${args.classifierModel}, ${args.latencyMs}
    )
    ON CONFLICT (event_id) DO UPDATE SET
      is_market_moving = EXCLUDED.is_market_moving,
      classifier_confidence = EXCLUDED.classifier_confidence,
      implied_assets = EXCLUDED.implied_assets,
      implied_asset_class = EXCLUDED.implied_asset_class,
      urgency = EXCLUDED.urgency,
      classifier_model = EXCLUDED.classifier_model,
      latency_ms = EXCLUDED.latency_ms;
  `);
}
```

- [ ] **12.2 Write `__tests__/persist.test.ts`:**

```typescript
import { describe, it, expect } from "vitest";
import postgres from "postgres";
import { persistClassification, markEventClassified } from "../persist";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("persist (live DB)", () => {
  it("upserts an event_classification row", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    // Pick a real event id from the dev DB
    const ev = await sql<{ id: string }[]>`SELECT id FROM events ORDER BY detected_at DESC LIMIT 1;`;
    if (ev.length === 0) {
      await sql.end();
      return;        // no events in DB; skip silently
    }
    const eventId = ev[0]!.id;

    await persistClassification({
      eventId,
      classification: {
        is_market_moving: true, urgency: "hot", category: "macro",
        implied_assets: ["RELIANCE", "TCS"], implied_asset_class: "equity", confidence: 0.8,
      },
      classifierModel: "test-model",
      latencyMs: 1500,
    });
    await markEventClassified(eventId);

    const r = await sql<{ urgency: string; implied_assets: string[] }[]>`
      SELECT urgency, implied_assets FROM event_classifications WHERE event_id = ${eventId};
    `;
    expect(r[0]?.urgency).toBe("hot");
    expect(r[0]?.implied_assets).toContain("RELIANCE");

    // cleanup
    await sql`DELETE FROM event_classifications WHERE event_id = ${eventId};`;
    await sql`UPDATE events SET classified_at = NULL WHERE id = ${eventId};`;
    await sql.end();
  });
});
```

- [ ] **12.3 Run:** `pnpm --filter @marketpulse/prediction-engine test src/__tests__/persist.test.ts` → 1 pass.

---

## Task 13 — `process.ts` orchestrator + `index.ts`

**Files:**
- Create: `packages/prediction-engine/src/process.ts`
- Create: `packages/prediction-engine/src/index.ts`
- Create: `packages/prediction-engine/src/__tests__/process.test.ts`

- [ ] **13.1 Write `process.ts`:**

```typescript
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { ProcessResult, AssetClass, Horizon, ClassifierOutput } from "./types";
import { preFilter } from "./pre-filter";
import { classifyEvent } from "./classifier";
import { retrievePrecedents } from "./retrieval";
import { macroSnapshot } from "./macro";
import { reason } from "./reasoner";
import { calibrate, bucketKey } from "./calibrator";
import { persistInsight, markEventClassified, markEventDeepAnalyzed, persistClassification } from "./persist";
import { resolveHorizonEnd } from "./horizon";

interface EventRow {
  id: string;
  source: string;
  title: string;
  summary: string | null;
  url: string | null;
  regions: string[];
  categories: string[];
  severity: string | null;
  rawPayload: unknown;
  occurredAt: Date;
  detectedAt: Date;
}

interface AssetRow { symbol: string; name: string; type: string; }

async function loadEvent(eventId: string): Promise<EventRow | null> {
  const rows = (await db.execute(sql`
    SELECT id, source, title, summary, url, regions, categories, severity,
           raw_payload AS "rawPayload", occurred_at AS "occurredAt", detected_at AS "detectedAt"
    FROM events WHERE id = ${eventId} LIMIT 1;
  `)) as unknown as EventRow[];
  return rows[0] ?? null;
}

async function loadAsset(symbol: string): Promise<AssetRow | null> {
  const rows = (await db.execute(sql`
    SELECT symbol, name, type FROM assets WHERE symbol = ${symbol} LIMIT 1;
  `)) as unknown as AssetRow[];
  return rows[0] ?? null;
}

function dbTypeToAssetClass(t: string): AssetClass {
  if (t === "equity" || t === "stock") return "equity";
  if (t === "index") return "index";
  if (t === "fx" || t === "forex") return "fx";
  if (t === "commodity") return "commodity";
  return "equity";  // safest default
}

export async function process(eventId: string): Promise<ProcessResult> {
  const start = Date.now();
  const event = await loadEvent(eventId);
  if (!event) throw new Error(`process: event ${eventId} not found`);

  // F1
  const pre = preFilter({
    ...event,
    sourceId: null,
    processedAt: null,
    classifiedAt: null,
    deepAnalyzedAt: null,
    ingestionLagMs: null,
    isScheduled: false,
    parentEventId: null,
  });
  if (!pre.pass) {
    await markEventClassified(event.id);
    return { eventId, classified: false, classification: null, insights: [], totalLatencyMs: Date.now() - start };
  }

  // F2
  const cls = await classifyEvent({
    title: event.title, summary: event.summary,
    categories: event.categories, regions: event.regions,
  });
  await persistClassification({
    eventId: event.id,
    classification: cls.output,
    classifierModel: cls.modelUsed,
    latencyMs: cls.latencyMs,
  });
  await markEventClassified(event.id);

  if (!cls.output.is_market_moving || cls.output.implied_assets.length === 0) {
    return { eventId, classified: true, classification: cls.output, insights: [], totalLatencyMs: Date.now() - start };
  }

  // D2 macro is per-event (one snapshot reused across implied assets).
  const macro = await macroSnapshot();

  // Process each implied asset.
  const insights: ProcessResult["insights"] = [];
  for (const symbol of cls.output.implied_assets) {
    const asset = await loadAsset(symbol);
    if (!asset) continue;        // unknown symbol; skip silently
    const ac = dbTypeToAssetClass(asset.type);
    const horizon: Horizon = cls.output.urgency === "breaking" ? "intraday" : "short";

    // D1
    const precedents = await retrievePrecedents({
      category: cls.output.category,
      assetClass: ac,
      horizon,
      excludeEventId: event.id,
      limit: 5,
    });

    // D3
    const r = await reason({
      eventTitle: event.title,
      eventSummary: event.summary,
      category: cls.output.category,
      symbol, assetName: asset.name, assetClass: ac,
      precedents, macro,
    });

    // D4
    // strip "(fallback: ...)" suffix from modelUsed for bucketKey stability
    const cleanModel = r.modelUsed.split(" ")[0]!;
    const cal = await calibrate({
      category: cls.output.category, assetClass: ac, horizon,
      model: cleanModel, rawConfidence: r.output.raw_confidence,
    });

    // D5
    const horizonEndsAt = await resolveHorizonEnd({
      startUtc: event.occurredAt,
      horizon, assetClass: ac,
    });

    const persisted = await persistInsight({
      eventId: event.id,
      symbol, assetClass: ac, horizon,
      classification: cls.output, reasoner: r.output,
      rawConfidence: r.output.raw_confidence,
      calibratedConfidence: cal.calibratedConfidence,
      calibrationBucketKey: cal.bucketKey,
      modelUsed: r.modelUsed,
      totalLatencyMs: cls.latencyMs + r.latencyMs,
      totalCostUsd: r.costUsd,
      reasonerLatencyMs: r.latencyMs,
      classifierLatencyMs: cls.latencyMs,
      precedents, macro, horizonEndsAt,
      priceAtPrediction: null,        // wired in Plan 06 when realtime price feed lands
    });
    insights.push(persisted);
  }

  await markEventDeepAnalyzed(event.id);
  return { eventId, classified: true, classification: cls.output, insights, totalLatencyMs: Date.now() - start };
}
```

- [ ] **13.2 Write `index.ts`:**

```typescript
export { process } from "./process";
export { classifyEvent } from "./classifier";
export { reason } from "./reasoner";
export { calibrate, bucketKey } from "./calibrator";
export { retrievePrecedents } from "./retrieval";
export { macroSnapshot } from "./macro";
export { resolveHorizonEnd } from "./horizon";
export { preFilter } from "./pre-filter";
export * from "./types";
```

- [ ] **13.3 Write `__tests__/process.test.ts`:**

This test mocks Groq + Anthropic and asserts that on a real event in dev DB, the orchestrator writes to all three tables (insights, prediction_chains, outcomes) and stamps `classified_at` + `deep_analyzed_at`.

```typescript
import { describe, it, expect, vi } from "vitest";

vi.mock("@marketpulse/ai", async () => {
  const actual = await vi.importActual<typeof import("@marketpulse/ai")>("@marketpulse/ai");
  return {
    ...actual,
    getGroqClient: vi.fn(() => ({
      chat: { completions: { create: vi.fn().mockResolvedValue({
        choices: [{ message: { content: JSON.stringify({
          is_market_moving: true, urgency: "hot", category: "macro",
          implied_assets: ["NIFTY50"], implied_asset_class: "index", confidence: 0.7,
        }) } }],
      }) } },
    })),
    getAnthropicClient: vi.fn(() => ({
      messages: { create: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: JSON.stringify({
          direction: "up", time_horizon: "short", raw_confidence: 0.7,
          explanation_beginner: "When rates fall, bank stocks tend to rise.",
          explanation_expert: "Repo cut compresses NIM short-term, lifts loan demand.",
          invalidation_conditions: "If RBI reverses within 24h.",
          historical_precedent: "Similar cuts in 2024 saw Bank Nifty +2-3%.",
          causal_chain: ["RBI cut", "rates down", "banks up"],
          precedent_support: "3 of 5 similar prior cuts moved Bank Nifty up within 5 days.",
          second_order: [],
        }) }],
        usage: { input_tokens: 1000, output_tokens: 400 },
      }) },
    })),
  };
});

import postgres from "postgres";
import { process } from "../process";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("process (live DB, mocked AI)", () => {
  it("writes insights/prediction_chains/outcomes for a real event", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    const ev = await sql<{ id: string }[]>`SELECT id FROM events ORDER BY detected_at DESC LIMIT 1;`;
    if (!ev[0]) { await sql.end(); return; }
    const eventId = ev[0].id;

    const r = await process(eventId);

    expect(r.classified).toBe(true);
    expect(r.classification?.is_market_moving).toBe(true);
    if (r.insights.length === 0) {
      // NIFTY50 must exist in assets after Plan 01 seed; if it doesn't, this test environment is broken.
      const a = await sql<{ symbol: string }[]>`SELECT symbol FROM assets WHERE symbol = 'NIFTY50';`;
      expect(a.length).toBe(1);
    } else {
      expect(r.insights[0]!.calibratedConfidence).toBeGreaterThan(0);
      const ins = await sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count FROM insights WHERE id = ${r.insights[0]!.insightId};
      `;
      expect(ins[0]!.count).toBe(1);
      // cleanup
      await sql`DELETE FROM outcomes WHERE insight_id = ${r.insights[0]!.insightId};`;
      await sql`DELETE FROM prediction_chains WHERE insight_id = ${r.insights[0]!.insightId};`;
      await sql`DELETE FROM insights WHERE id = ${r.insights[0]!.insightId};`;
    }
    await sql`DELETE FROM event_classifications WHERE event_id = ${eventId};`;
    await sql`UPDATE events SET classified_at = NULL, deep_analyzed_at = NULL WHERE id = ${eventId};`;
    await sql.end();
  });
});
```

- [ ] **13.4 Run all unit tests:** `pnpm --filter @marketpulse/prediction-engine test` → all pass.

---

## Task 14 — Wire prediction engine into ingest-gdelt

**Files:**
- Modify: `apps/api/src/jobs/ingest-gdelt.ts`
- Modify: `apps/api/package.json` (add workspace dep)

- [ ] **14.1 Add workspace dep**

Edit `apps/api/package.json`. In the `"dependencies"` block add:

```json
    "@marketpulse/prediction-engine": "workspace:*",
```

Then run `pnpm install` from repo root.

- [ ] **14.2 Find the event-insert site in `ingest-gdelt.ts`**

The file inserts events into the `events` table somewhere in its main loop. Locate the insert that returns the new event id. (If the existing code does not return ids, modify the insert to do so.)

- [ ] **14.3 Add the trigger call**

After each successful insert that returns a fresh `id`, call `predictionEngine.process(id)` in a fire-and-forget pattern with error logging. Wrap in `Promise.allSettled` if multiple events insert per run, so a single bad event doesn't poison the batch:

```typescript
import { process as runPredictionEngine } from "@marketpulse/prediction-engine";

// ... after the insert loop, collect all freshly-inserted event ids, then:
const results = await Promise.allSettled(
  freshlyInsertedEventIds.map((id) => runPredictionEngine(id)),
);
let succeeded = 0, failed = 0;
for (const r of results) {
  if (r.status === "fulfilled") succeeded++;
  else { failed++; console.error("[ingest-gdelt] prediction failed:", r.reason instanceof Error ? r.reason.message : r.reason); }
}
console.log(`[ingest-gdelt] prediction engine: ${succeeded} ok, ${failed} failed`);
```

The exact insertion point depends on existing code — read `apps/api/src/jobs/ingest-gdelt.ts` first and integrate at the natural seam (probably right after the existing `db.insert(events).values(rows).returning({id})` or similar).

- [ ] **14.4 Type-check**

Run: `pnpm --filter @marketpulse/api exec tsc --noEmit 2>&1 | tail -10`.
Expected: zero NEW errors. Pre-existing api-package errors (if any) stay; do not fix.

---

## Task 15 — tRPC route for manual triggering

**Files:**
- Create: `apps/api/src/trpc/routers/predictions.ts`
- Modify: `apps/api/src/trpc/router.ts`

- [ ] **15.1 Inspect existing router shape**

Run `cat apps/api/src/trpc/router.ts | head -30` to see how other sub-routers are registered. Mirror that pattern.

- [ ] **15.2 Write `predictions.ts`:**

```typescript
import { z } from "zod";
import { router, protectedProcedure } from "../trpc";    // adjust path if different
import { process as runPredictionEngine } from "@marketpulse/prediction-engine";

export const predictionsRouter = router({
  triggerProcessForEvent: protectedProcedure
    .input(z.object({ eventId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      // Admin-only: verify ctx.user.role or a specific user_id.
      // For v1, any authenticated user can trigger (rate-limited by existing middleware).
      const result = await runPredictionEngine(input.eventId);
      return result;
    }),
});
```

If the existing router uses `publicProcedure` / different naming, adapt. Keep the procedure name `triggerProcessForEvent`.

- [ ] **15.3 Register in `router.ts`**

Add an import for `predictionsRouter` and include it in the appRouter object.

- [ ] **15.4 Type-check**

Run: `pnpm --filter @marketpulse/api exec tsc --noEmit`.
Expected: zero new errors.

---

## Task 16 — Live integration test (opt-in)

**Files:**
- Create: `packages/prediction-engine/src/__tests__/live.integration.test.ts`

- [ ] **16.1 Write the test:**

```typescript
import { describe, it, expect } from "vitest";
import postgres from "postgres";
import { process } from "../process";

const live = process.env.RUN_LIVE_AI === "1" && !!process.env.DATABASE_URL && !!process.env.GROQ_API_KEY && !!process.env.ANTHROPIC_API_KEY;
const d = live ? describe : describe.skip;

d("live AI integration (RUN_LIVE_AI=1)", () => {
  it("classifies + reasons on a real event end-to-end", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    const ev = await sql<{ id: string }[]>`
      SELECT id FROM events
      WHERE classified_at IS NULL
      ORDER BY detected_at DESC LIMIT 1;
    `;
    if (!ev[0]) { await sql.end(); return; }
    const eventId = ev[0].id;

    const r = await process(eventId);
    expect(r.classified).toBe(true);
    if (r.classification?.is_market_moving) {
      expect(r.insights.length).toBeGreaterThan(0);
      for (const ins of r.insights) {
        expect(ins.calibratedConfidence).toBeGreaterThan(0);
        expect(ins.totalCostUsd).toBeGreaterThan(0);
      }
    }
    // Don't clean up — leave the artifacts for inspection.
    await sql.end();
  }, 90_000);
});
```

- [ ] **16.2 Sanity-run with mocks (it should skip):** `pnpm --filter @marketpulse/prediction-engine test` → all unit tests pass; live test reports "skip" or filtered out.

- [ ] **16.3 Optional: live run with `RUN_LIVE_AI=1`**

```bash
set -a && source .env && set +a && RUN_LIVE_AI=1 pnpm --filter @marketpulse/prediction-engine test src/__tests__/live.integration.test.ts
```

Cost guard: this hits paid Anthropic Opus + extended thinking — expect ~$0.05–0.15 per run. Run **once** as a smoke check, not in CI.

---

## Task 17 — Final repo type-check + state confirmation

- [ ] **17.1 Repo type-check**

Run: `pnpm type-check 2>&1 | tail -30`.
Expected: `@marketpulse/prediction-engine` clean. Pre-existing apps/web errors persist (acknowledged in Plan 01 memory). Note any NEW error in api/db/ai/realtime/shared as a regression to fix before reporting DONE.

- [ ] **17.2 git status (read-only)**

Run: `git status --short packages/prediction-engine apps/api`.
Expected: a list of new files in `packages/prediction-engine/`, plus modifications to `apps/api/src/jobs/ingest-gdelt.ts`, `apps/api/src/trpc/router.ts`, `apps/api/package.json`, and one new `apps/api/src/trpc/routers/predictions.ts`. **No commits.**

- [ ] **17.3 Update `MEMORY.md`**

Add a one-line entry under the project memory pointer for Plan 02 completion. (Controller does this; not the implementer.)

---

## Self-Review

**Spec coverage:**
- §3 fast path F1 → Task 3 ✓; F2 → Tasks 4–5 ✓; F3 fan-out → Task 13 (process orchestrator) ✓
- §3 deep path D1 retrieval → Task 6 ✓; D2 macro → Task 7 ✓; D3 reasoner → Tasks 8–9 ✓; D4 calibrator → Task 10 ✓; D5 persist → Task 12 ✓
- §3 horizon end times → Task 11 ✓
- §3 fail-open classifier → Task 5 (fail-open path) ✓
- §3 forbidden-word guard + low-confidence floor → Task 9 (validate fn) ✓
- §3 fallback Sonnet/Haiku for reasoner → Task 9 ✓
- §3 cost tracking → Task 9 (estimateCost) + Task 12 (total_cost_usd) ✓
- §1 single public entry `predictionEngine.process(event)` → Task 13 ✓
- Module-boundary discipline → Task 13.2 (index.ts only re-exports public surface) ✓

**Type consistency:**
- `Direction`, `Horizon`, `EventCategory`, `AssetClass`, `Urgency` defined once in types.ts, used everywhere. ✓
- `ClassifierOutput`, `ReasonerOutput`, `MacroSnapshot`, `PrecedentMatch` typed once. ✓
- `bucketKey` produced by calibrator, consumed by persist — same string format. ✓

**Placeholder scan:** no TBD/TODO/"implement later". Task 14 says "natural seam" because the implementer needs to read the existing file to find the right insertion point — the *guidance and code* are concrete; the location is reasonably ambiguous and explicit so. Task 15 admits to "adapt if existing router uses different naming" because the router file shape isn't reproduced here, but the procedure code is concrete.

**Out-of-scope deferrals (documented inline):**
- `priceAtPrediction = null` until realtime price feed lands (Plan 06).
- `rbiRepo` / `gsec10y` macro fields stay null until FRED ingest in Plan 04.
- Redis Streams workers deferred until Plan 04 ingestion expansion.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-01-plan-02-prediction-engine.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per phase, two-stage review.
2. **Inline Execution** — batched checkpoints in this session.

Which approach?
