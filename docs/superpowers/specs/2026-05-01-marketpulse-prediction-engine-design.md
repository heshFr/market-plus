# MarketPulse — Prediction Engine, Trust Loop & Daily-Driver Design

**Status:** Approved design (brainstormed and locked 2026-05-01). Implementation not yet started.
**Branch:** `feat/marketpulse-app`
**Owner:** Hetesh (solo dev)
**Authoritative for:** the next 8–14 weeks of MarketPulse work, replacing prior pivot scope.

---

## 0. Context (read this first if you are picking up cold)

### What MarketPulse is becoming

A **prediction-first India trader companion**. The product opens to a list of today's directional calls (up/down/unclear) per Indian asset, each with a calibrated confidence score backed by the model's measured historical hit rate on similar past events. Users drill into a yesterday/now/future timeline per asset, then deep-link into their broker (Groww / Zerodha / Upstox / Angel One) to execute themselves. We never place orders.

The defining differentiator vs. competitors (LevelFields, Incite AI, Stock Titan, etc.) is a **public, always-visible track record**. Every insight has a pending → hit/miss badge that resolves automatically at the prediction's horizon end. A public `/track-record` page shows hits, misses, calibration plots, and worst-recent categories from day 1 of launch. Trust is earned through transparency, not claimed through marketing.

### What MarketPulse was before this pivot

The branch `feat/marketpulse-app` represents a *prior* pivot (from "generic AI markets dashboard" to "event-first explainable global markets companion"). That pivot is ~90% built: events table, GDELT ingestion, AI-generated insights with Learn/Expert mode, Indian broker connection scaffolding, Supabase RLS, dashboard / asset detail / event detail / onboarding / settings/broker / methodology / terms / privacy pages all rendered, deploy config in place.

Critical gaps in that prior state (which this design closes):

- No outcome tracking — insights make predictions but no system records whether they were right.
- No accuracy / calibration — the same model claiming 90% confidence has no measured hit rate to back it up.
- No track-record UI — users have no way to verify the predictions are any good.
- Dashboard, portfolio, alerts pages still render `SAMPLE_HOLDINGS` / `SAMPLE_INSIGHTS` / `SAMPLE_HISTORY` mock data.
- Realtime worker (Bun WS) runs but the web app doesn't subscribe — prices are placeholder dashes.
- Charts are stubs.
- Alert rules can be saved, but no evaluation engine fires them; no delivery transport wired.
- Asset universe is 94 mostly-US/crypto/macro assets; brokers are India-only — mismatch.
- Ingestion is GDELT-only; no NSE/BSE/RBI/SEBI primary sources, no Reddit/Stocktwits sentiment, no economic calendar.

### Why this design exists

The user's stated goal was an "everyday usable app for normal people or traders such that predictions are accurate 100%". After pushback, the goal was reframed (and accepted) to: "be earlier and more correct than retail-grade news + a human's gut, with a verifiable, calibrated, public track record." The original "1000b\$ feel" expectation, daily ritual ("open app → see today's call → drill into insights → open broker → trade"), India focus, and aspiration toward high accuracy all remain.

### Six locked decisions (the brainstorm record)

1. **Goal reframe** — verifiable track record + calibrated confidence (not literal 100% accuracy).
2. **Edge axis** — speed + reasoning + coverage, all in scope, sequenced.
3. **Asset universe** — India equities (Nifty 50 + Bank Nifty + Nifty Next 50, ~150 stocks) + Indian indices + INR/USD + crude (Brent + WTI) + gold (XAU + MCX gold).
4. **Daily ritual** — pre-market briefing is the primary surface; live event tab + EOD recap are secondary tabs.
5. **Prediction pipeline** — two paths: fast classifier (3s, Groq, fires "⚡ analyzing" alert) + deep multi-stage chain (15–30s, Claude Opus with retrieval + macro + calibration).
6. **Track record visibility** — publish everything always (no hidden hit rates, no curated wins).

### Approach (locked)

Extend the existing `feat/marketpulse-app` branch. New work goes into clearly-bounded packages so the prediction engine can be lifted to a separate service later if needed. We do NOT restart the branch.

### Stack (unchanged from current state)

- Monorepo: Turborepo + pnpm workspaces.
- `apps/web` — Next.js 14 (App Router), Tailwind, lightweight-charts, RSC-by-default.
- `apps/api` — Hono on Vercel functions + tRPC.
- `apps/realtime` — Bun WebSocket worker (deployed Render Free).
- `packages/db` — Drizzle ORM on Supabase Postgres with RLS.
- `packages/ai` — Anthropic SDK + Groq SDK; current single-shot prompt path.
- Upstash Redis (cache + streams + counters), Upstash QStash (cron + signed webhooks).
- Supabase Auth (email + OAuth).

### Provisioned third-party keys (ready to use)

Supabase, Upstash Redis, Upstash QStash, Finnhub, GNews, NewsAPI, Marketaux, Anthropic, Groq, FRED. Local-only: `BROKER_ENCRYPTION_KEY`, `INTERNAL_JOB_KEY`. Pending for v1: Resend (promote from optional to required), VAPID keys for web push (generate at build), Telegram bot token (post-broker-flow).

### Glossary (terms you will see throughout)

- **Event** — a real-world occurrence ingested from a source (news, filing, calendar). Stored in `events`.
- **Implied asset** — a symbol the fast classifier guesses is affected by an event. Source of truth: `event_classifications.implied_assets`.
- **Insight** — a generated directional call (up / down / unclear) for one (event, asset) pair, with confidence and explanation. Stored in `insights`.
- **Outcome** — the resolution of an insight against realized price at horizon end. Stored in `outcomes`.
- **Calibration bucket** — a (category, asset_class, horizon, model) tuple that gets its own measured hit rate and confidence-correction factor. Stored in `model_calibration`.
- **Calibrated confidence** — the user-facing confidence number after the calibrator scales the raw model confidence by the bucket's measured correction factor.
- **Fast path** — Stage F1–F3 of the pipeline (≤3s, no direction committed, fires the ⚡ alert).
- **Deep path** — Stage D1–D5 of the pipeline (15–30s, commits direction + horizon + calibrated confidence + chain trace).
- **Horizon** — `intraday | short | medium | long` (≈ end-of-day / 5d / 20d / 90d).
- **Track record** — the public, always-visible accuracy artifact at `/track-record`.

---

## 1. Architecture & module boundaries

### Pipeline at a glance

```
Ingestion ──▶ Event Bus ──▶ Fast Classifier ──▶ Push Alert
(Coverage)   (Redis        (3s, Groq)          ("⚡ analyzing")
              Streams)            │
                                  ▼
                            Deep Reasoner
                            (15–30s, Claude Opus +
                             retrieval + macro context)
                                  │
                                  ▼
                            Calibrator ──▶ Insights Table
                            (adjusts confidence
                             from historical hit-rate)

                            Outcome Tracker ──▶ Outcomes Table
                            (T+horizon job:    ──▶ Calibration
                             realized direction)    Table

                            Surface Layer:
                              • Pre-market briefing (primary)
                              • Live event tab
                              • EOD recap tab
                              • Asset detail (yesterday/now/future)
                              • Watchlist + alert triggers
                              • Broker deep-link button
```

### Monorepo layout — what's new, modified, removed

```
apps/
  web/                          MOD  redesign dashboard, keep auth/RLS/onboarding
  api/                          MOD  add new tRPC routers, jobs, alert evaluator
  realtime/                     MOD  finally wire to web (existed unused)

packages/
  prediction-engine/   NEW       fast classifier + deep reasoner + calibrator
  ingestion/           NEW       source adapters (uniform shape)
  outcome-tracker/     NEW       scheduled outcome resolution + calibration trigger
  notifications/       NEW       web push, email (Resend), Telegram, in-app
  ai/                  MOD       keep for now; prediction-engine wraps it
  db/                  MOD       add 8 tables + 7 columns on existing tables
  brokers/             MOD       add deep-link URL builders per broker
  shared/              KEEP
```

### Service boundaries (monolith deploy, modular code)

Each new package exposes a single public interface; no cross-import of internals.

- `prediction-engine.process(event) → void` (writes insights + chains + outcomes via injected db client).
- `prediction-engine.predict(event, asset) → Insight` (sole AI entry point for the rest of the system).
- `ingestion.adapters[source].fetch(cursor) → AsyncIterable<RawEvent>`.
- `outcome-tracker.resolve(insight) → Outcome` (pure function over a price snapshot).
- `notifications.send(user, channel, payload) → DeliveryResult`.

When the prediction engine grows to need a Python or GPU runtime, it lifts out as a separate service in roughly one week of work. None of the consumers (web, api jobs) need to change beyond a base URL.

### Deploy targets (mostly already configured)

- Vercel × 2: `marketpulse-web`, `marketpulse-api` (existing).
- Render Free: `marketpulse-realtime` Bun WS (existing; web client subscription is the missing wiring).
- Upstash QStash schedules: existing 3 (`ingest-gdelt`, `backfill-insights`, `sync-holdings`) + 4 new (see §7 and §9).
- Supabase: Postgres + Auth + Storage (existing).

### What gets deleted (during cleanup pass)

- `apps/web/.../portfolio/page.tsx` `SAMPLE_HOLDINGS` constant.
- `apps/web/.../alerts/page.tsx` `SAMPLE_HISTORY` mock.
- `apps/web/.../insights/page.tsx` `SAMPLE_INSIGHTS` mock.
- Legacy `landing/*`, `widgets/price-chart-widget.tsx`, `onboarding/*-step.tsx` (per existing tech-debt list).
- `next.config.ts` `typescript.ignoreBuildErrors=true` flip back to false after legacy code is removed.

---

## 2. Data model

Eight new tables and targeted column additions on existing ones. RLS preserved on every user-scoped table; system-owned tables are read-only to users via tRPC.

### New tables

**`outcomes`** — one row per insight, the heart of the track-record system.

```
id                     uuid pk
insight_id             uuid fk → insights.id (unique)
symbol                 varchar(20)
predicted_direction    varchar(10)
predicted_horizon      varchar(12)
horizon_ends_at        timestamptz
price_at_prediction    numeric(18,6)
price_at_horizon       numeric(18,6) NULL
realized_direction     varchar(10)   NULL  -- up | down | flat
hit                    boolean       NULL
return_pct             numeric(8,4)  NULL
resolved_at            timestamptz   NULL
resolution_source      varchar(20)
created_at             timestamptz
indexes: (symbol), (resolved_at), (horizon_ends_at WHERE resolved_at IS NULL)
```

**`model_calibration`** — per-class hit rate, used by the calibrator at predict time.

```
id                     uuid pk
bucket_key             text unique     -- "{category}:{asset_class}:{horizon}:{model}"
category               varchar(40)
asset_class            varchar(20)
horizon                varchar(12)
model                  varchar(40)
n_predictions          integer
n_resolved             integer
n_hits                 integer
hit_rate               real
brier_score            real
confidence_correction  real
last_updated           timestamptz
window_days            integer         -- rolling window (90 default)
```

**`event_classifications`** — fast-path output, separated from full insight.

```
id                     uuid pk
event_id               uuid fk → events.id (unique)
is_market_moving       boolean
classifier_confidence  real
implied_assets         text[]          -- INDIA universe only
implied_asset_class    varchar(20)
urgency                varchar(10)     -- breaking | hot | normal
classifier_model       varchar(40)
latency_ms             integer
created_at             timestamptz
```

**`prediction_chains`** — full reasoning trace per insight (audit + UI).

```
id                     uuid pk
insight_id             uuid fk → insights.id (unique)
stages                 jsonb           -- [{stage, input, output, ms}, ...]
retrieved_precedents   uuid[]          -- prior event ids used
macro_snapshot         jsonb           -- {nifty, vix, inrusd, brent, gold} at predict time
total_latency_ms       integer
total_cost_usd         numeric(8,5)
created_at             timestamptz
```

**`watchlists`** — per-user assets (drives push targeting + dashboard personalization).

```
id                     uuid pk
user_id                uuid fk → auth.users
symbol                 varchar(20)
alert_threshold_pct    numeric(5,2)    -- price move alerts; null = off
added_at               timestamptz
unique(user_id, symbol)
RLS: user_id = auth.uid()
```

**`push_subscriptions`** — web push endpoints.

```
id                     uuid pk
user_id                uuid fk → auth.users
endpoint               text
p256dh_key             text
auth_key               text
user_agent             text
created_at             timestamptz
unique(user_id, endpoint)
RLS: user_id = auth.uid()
```

**`nse_trading_calendar`** — for outcome horizon math.

```
trading_date           date pk
is_holiday             boolean
holiday_name           text NULL
session_open           timestamptz     -- IST
session_close          timestamptz     -- IST
seeded for 2026–2027 from NSE official holiday list
```

**`audit_log`** — security-sensitive actions.

```
id              uuid pk
user_id         uuid nullable
actor           varchar(20)            -- user | system | admin
action          varchar(40)            -- broker.connect, calibration.override, ...
target_type     varchar(40)
target_id       text
metadata        jsonb
created_at      timestamptz
```

### Modifications to existing tables

`insights` — add 4 columns:

```
+ raw_confidence          real
+ calibrated_confidence   real
+ calibration_bucket_key  text
+ asset_class             varchar(20)
```

`events` — add 5 columns:

```
+ classified_at           timestamptz NULL
+ deep_analyzed_at        timestamptz NULL
+ ingestion_lag_ms        integer
+ is_scheduled            boolean default false
+ parent_event_id         uuid NULL references events(id)
```

`users` — add 2 columns:

```
+ preferred_broker        varchar(20) NULL
+ notification_prefs      jsonb       -- per-channel-per-type prefs (see §6)
```

`assets` seed change — replace 94-asset US/crypto seed with **India-first universe** (~190 rows): Nifty 50 + Nifty Next 50 + Bank Nifty 12 + 10 indices (Sensex, Nifty IT, Nifty Bank, Nifty Auto, Nifty Pharma, Nifty FMCG, Nifty Metal, Nifty Realty, Nifty Energy, Nifty Midcap 100) + INR/USD + Brent + WTI + XAU + MCX gold contract. Tier 1 = Nifty 50 + indices + macro pairs. Migration drops old non-India equity rows (no foreign-key dependents on `assets` since it is reference data).

### Migration mechanics

- Single Drizzle migration `0003_predict_engine_and_outcomes.sql`.
- All new tables RLS-enabled; `enable row level security; alter table … force row level security;`.
- System-owned tables (`outcomes`, `model_calibration`, `event_classifications`, `prediction_chains`, `nse_trading_calendar`, `audit_log`): no SELECT policy for authenticated; access only via tRPC procedures using service role.
- Existing `verify-migration.ts` script extended to assert RLS on new tables.
- Backfill: existing 60+ insights get `raw_confidence = confidence_score`, `calibrated_confidence = confidence_score`, no historical outcomes seeded (calibration starts fresh).

---

## 3. Prediction pipeline

`packages/prediction-engine`. Single public entry: `predictionEngine.process(event)`. Internally a 5-stage chain split across two paths.

### Path 1 — Fast classifier (target ≤3s, p95 ≤5s)

Trigger: every event from ingestion fans into Redis Stream `events:incoming`. A worker consumes and calls the fast path.

**Stage F1 — Pre-filter (no AI, ~5ms).** Drop dupes (URL hash + title trigram against last 6h). Drop low-severity GDELT events (severity < 0.3 unless in a watched theme). Drop non-English source language until a translation adapter is wired (defer).

**Stage F2 — Classifier (Groq Llama-3.3-70b, ~1.5s).** Single-shot prompt; returns:

```json
{
  "is_market_moving": true,
  "urgency": "breaking | hot | normal",
  "category": "geopolitical | earnings | macro | corp_action | regulatory | commodity | currency | noise",
  "implied_assets": ["RELIANCE", "ONGC"],
  "implied_asset_class": "equity | index | fx | commodity",
  "confidence": 0.0
}
```

System prompt includes 6 worked examples covering the chains we care about (Hormuz → crude → ONGC, RBI rate cut → banks, US tariff → IT services, OPEC cut → IndiGo, INR depreciation → IT exporters, gold spike → MCX gold). Hard rule: only Indian symbols allowed in `implied_assets`.

**Stage F3 — Fan-out.**

- Write `event_classifications` row.
- If `is_market_moving == true && urgency in {breaking, hot}`: push notification immediately to all users watching any `implied_asset` with body "⚡ {category}: {title} — analyzing impact on {symbol}". Enqueue deep path immediately (Redis Stream `events:deep`).
- Else if `is_market_moving == true && urgency == normal`: enqueue deep path with 60s delay (batched).
- Else: stop. Mark `events.classified_at`, no insight, no alert.

The fast path **never commits a direction**. It only flags that something is worth analyzing. This is the trust contract: we never alert "going up" until the deep path has actually thought about it.

### Path 2 — Deep reasoner (target 15–30s, p95 ≤45s)

Runs once per (event, implied_asset) pair. Stages run sequentially; each stage's output is fed to the next and saved into `prediction_chains.stages[]` for audit.

**Stage D1 — Retrieval (~500ms, no AI).** Postgres query: pull last 90 days of resolved insights where (category, asset_class, horizon) match. Sort by similarity = `cosine(event_title_embedding, prior_event_title_embedding)` using pgvector. Top 5. Without pgvector, degrade to category+asset_class match. Output: `[{event_title, predicted_direction, realized_direction, hit, return_pct, days_ago}]`.

**Stage D2 — Macro snapshot (~200ms, no AI).** Single query against latest cached prices: Nifty 50, Bank Nifty, India VIX, INR/USD, Brent, gold. Plus RBI repo rate (FRED-cached) and 10y G-sec yield. Typed `MacroSnapshot` object.

**Stage D3 — Deep reasoner (Claude Opus 4.7 with extended thinking, 10–25s).** Single prompt, structured input. System prompt extends the existing `INSIGHT_SYSTEM_PROMPT` with: "You receive: event, asset, 5 historically similar events with outcomes, current macro state. Reason step-by-step: (1) identify causal chain event → primary_market → affected_asset, (2) check if precedents support or refute that chain, (3) check macro for amplifiers/dampeners, (4) state direction + horizon + invalidation. Confidence MUST be conditioned on precedent hit-rate." Returns the existing `InsightOutput` shape plus:

```json
{
  "causal_chain": ["USA-Iran tension", "Brent crude up", "ONGC realizations rise"],
  "precedent_support": "4 of 5 similar events resulted in ONGC up within 5 trading days",
  "second_order": [{"symbol": "INDIGO", "direction": "down", "reason": "fuel cost"}]
}
```

**Stage D4 — Calibrator (~50ms, no AI).** Look up `model_calibration` for `bucket_key = "{category}:{asset_class}:{horizon}:{model}"`.

- If `n_resolved >= 30`: `calibrated_confidence = raw_confidence × confidence_correction`, clamped to 0.05–0.95.
- If `n_resolved < 30`: `calibrated_confidence = raw_confidence × 0.7` (uncertainty discount until measured).

The user-facing badge always shows `calibrated_confidence`. Raw value is logged for audit.

**Stage D5 — Persist & schedule.** Insert `insights` row (raw + calibrated). Insert `prediction_chains` with stage trace, retrieved precedents, macro snapshot, latency, cost. Insert `outcomes` row with `horizon_ends_at` set per horizon table:

| horizon | resolution delay |
|---|---|
| intraday | end of same trading day (15:30 IST) |
| short | T+5 trading days @ 15:30 |
| medium | T+20 trading days @ 15:30 |
| long | T+90 trading days @ 15:30 |

Push notification to watchers: "📊 {symbol}: {direction} • {confidence}% • {horizon} — {causal_chain[0]}". Replaces the earlier ⚡ analyzing alert in the same notification thread on supporting platforms.

### Cost & latency budget — full pipeline per (event, asset)

(Spans both paths. Fast path always runs; deep path runs only for market-moving events. Numbers are p50.)

| Stage | Path | Time | Cost |
|---|---|---|---|
| F1 pre-filter | fast | 5ms | 0 |
| F2 classifier (Groq) | fast | 1.5s | $0.0003 |
| D1 retrieval | deep | 500ms | 0 |
| D2 macro | deep | 200ms | 0 |
| D3 reasoner (Opus + thinking) | deep | 18s | $0.08 |
| D4 calibrator | deep | 50ms | 0 |
| D5 persist | deep | 100ms | 0 |
| **Total when deep path runs** | | **~20s** | **~$0.08** |
| **Total when only fast path runs (noise event)** | | **~1.5s** | **~$0.0003** |

At 200 market-moving events/day × 3 implied assets each = 600 deep calls/day × $0.08 = ~$48/day, ~$1,440/month at peak. Pre-launch real load is roughly 10× lower. Anthropic budget headroom acceptable.

### Failure modes & fallbacks

- Classifier returns malformed JSON: retry once at temperature 0; on second fail, treat as `is_market_moving=true, urgency=normal` (fail open to deep path).
- Deep reasoner timeout (>60s): fall back to Sonnet without extended thinking; flag `degraded=true`; UI shows subtle "fast analysis" badge.
- Both Anthropic models down: route to Groq Llama for the deep path; flag `degraded=true`. Never silently substitute — the user sees which model produced the call.
- Calibration bucket missing: discount confidence by 30%; no error.
- Forbidden-word guard trips: existing behavior — throw, retry once, on second fail return no insight (the event still gets the ⚡ classifier alert).

---

## 4. Ingestion (the coverage + speed edge)

`packages/ingestion`. Each source is a typed adapter that emits normalized `RawEvent` rows into Redis Stream `events:incoming` as fast as possible.

### Adapter contract

```ts
interface SourceAdapter {
  name: string;
  cadence: { type: "cron" | "stream" | "longpoll"; schedule?: string };
  fetch(cursor: Cursor): AsyncIterable<RawEvent>;
  parse(payload: unknown): RawEvent | null;
}
interface RawEvent {
  source: string;
  source_id: string;
  occurred_at: Date;
  detected_at: Date;
  title: string;
  summary: string | null;
  url: string | null;
  regions: string[];
  raw_categories: string[];
  severity: number | null;
  raw_payload: object;
}
```

Adapters never call AI. Classification belongs to the prediction engine. This separation lets us add sources without touching reasoning code.

### v1 source roster (priority order, ~15 adapters)

**Tier 1 — already wired or trivial (week 1)**

| Source | Type | Cadence | Why |
|---|---|---|---|
| GDELT | News aggregator | cron 10min (existing) | Geopolitical + global breaking |
| NewsAPI.org | News aggregator | cron 10min | Coverage of GDELT misses |
| GNews | News aggregator | cron 10min | India regional |
| Marketaux | Market-tagged news | cron 10min | Pre-tagged with symbols |

**Tier 2 — India-specific primary sources (week 2)**

| Source | Type | Cadence | Why |
|---|---|---|---|
| NSE corporate filings | RSS + scrape | cron 5min | Earnings, board meetings, dividends, splits direct from exchange |
| BSE corporate filings | RSS | cron 5min | BSE-only listings |
| SEBI orders & circulars | RSS | cron 30min | Regulatory shocks |
| RBI press releases | RSS + scrape | cron 30min | Repo rate, policy, FX intervention |
| MCA filings | scrape (light) | cron 1h | Corp restructurings |

**Tier 3 — speed/sentiment lead indicators (week 3)**

| Source | Type | Cadence | Why |
|---|---|---|---|
| Reddit (r/IndianStockMarket, r/IndiaInvestments, r/wallstreetbets) | OAuth poll | cron 2min | Retail sentiment 30–120s ahead of news wires |
| Stocktwits | public stream | longpoll continuous | Stock-specific tickers |
| Twitter/X via paid API or Nitter | stream/poll | continuous | Breaking lead; gated behind feature flag |
| Telegram public channels | userbot poll | cron 1min | Indian trading groups; ToS-careful |

**Tier 4 — calendars + macro (week 3)**

| Source | Type | Cadence | Why |
|---|---|---|---|
| ForexFactory economic calendar | scrape | cron 1h | Pre-known events (CPI, PMI, Fed, RBI dates) become *scheduled events* |
| OPEC announcements | RSS | cron 1h | Crude shock source |
| Fed/FOMC schedule + statements | scrape | cron 1h | Macro on India indirectly via INR/yields |
| FRED data releases | API (key in hand) | cron 1h | US macro context |

### Two ingestion modes

**Mode A — Reactive (current model, expanded).** Source emits `RawEvent` → dedup → push to `events:incoming` → fast classifier picks up.

**Mode B — Scheduled events (new).** For ForexFactory + earnings calendar, pre-create events 24h ahead with `is_scheduled = true`. 30 min before scheduled time: re-trigger the classifier with current macro snapshot. At `occurred_at`: a separate "release adapter" fetches the actual outcome (CPI print, earnings result) and emits a follow-up event linked via `parent_event_id`. This gives the pre-market briefing real signal: by 8am IST we know "today: RBI policy at 10:00, Reliance earnings after-hours, US CPI at 6pm."

### Dedup strategy (multi-layer, defense in depth)

1. Per-source unique constraint on `(source, source_id)` — already present.
2. Cross-source: Redis SET `event:dedup:{normalized_url_hash}` with 24h TTL. Hit → drop.
3. Title-similarity: Redis SET of normalized title trigrams from last 6h. ≥0.85 similarity → link as duplicate (`raw_payload.duplicate_of`) instead of dropping. Preserves the second source as confirmation signal.

### Speed budget per source

- News APIs: dominated by 10-min poll cadence. Edge here is coverage, not speed.
- Reddit/Stocktwits: 2-min poll → ~60s avg lag. Lower needs streaming APIs (paid).
- NSE/BSE filings: 5-min poll → ~150s avg. Exchange RSS itself lags 30–60s.
- Twitter/X: streaming gives 5–15s lag. Cost-gated.

### Failure & monitoring

- Each adapter writes `ingestion_runs` row per execution: `(source, started_at, ended_at, n_events, n_errors, error_summary)`.
- 3 consecutive failures: mark `unhealthy` in Redis; admin notification; do not auto-disable.
- Per-source lag SLO: `detected_at - occurred_at` p95 logged into `events.ingestion_lag_ms`. Visible on `/admin/sources`.

### Deferred past v1

TradingView idea stream, LinkedIn news, paid Bloomberg/Reuters wires, alternative data (shipping AIS, satellite imagery, web traffic).

---

## 5. Surface layer (the UI)

`apps/web` redesign. Five primary surfaces + admin.

### Information architecture

```
/                          landing (existing, unchanged)
/login, /signup, /onboarding (existing)

/dashboard                 home, three tabs:
  ├── ?tab=premarket       default 06:00–09:15 IST, primary surface
  ├── ?tab=live            default 09:15–15:30 IST
  └── ?tab=eod             default 15:30 IST onward

/asset/[symbol]            yesterday/now/future timeline + chart + insights + outcomes
/event/[id]                single event deep dive (existing, expand with chain trace)
/watchlist                 personal asset list + alert thresholds
/track-record              public: hit rate by category, by horizon, by asset
/portfolio                 real broker holdings (replaces SAMPLE_HOLDINGS)
/alerts                    rule builder (real backend now)

/settings                  profile, ui_mode (Learn/Expert), region_focus
/settings/broker           broker connections (existing)
/settings/notifications    channels: web push, email, telegram

/methodology, /privacy, /terms (existing)

/admin/sources             internal: source health + lag SLO
/admin/calibration         internal: bucket hit rates + corrections
/admin/cost                internal: AI calls per day, $ spent
```

Server defaults `?tab=` based on time-of-day-IST. User can override.

### Surface 1 — Pre-market briefing (primary)

Top to bottom on the page:

1. **Hero "Today's setup"** — calendar lane of scheduled events for today in IST order (RBI 10:00, Infosys earnings 16:00, US CPI 18:00). Each tile: time, event, expected impact tier, affected indices/assets. From `events.is_scheduled = true`. Macro strip: Nifty futures overnight, Asian markets, Brent overnight, INR/USD, US close, India VIX (live from realtime worker).
2. **High-conviction calls** (3–5 cards, ranked by `calibrated_confidence DESC`, then `precedent_support` strength) — per card: asset chip + direction arrow + calibrated confidence % + horizon badge + 1-line causal chain. Inline track-record badge: "this category × this horizon: 68% hits over last 41 calls" (link to `/track-record?bucket=...`). **Open in broker** button. Tap → `/asset/[symbol]?from=premarket&insight=...`.
3. **Watchlist row** (horizontal scroll) — tracked assets, last-night events count, calibrated direction if any insight in last 24h, live price.
4. **Overnight events feed** (collapsed) — all events ingested 15:30 yesterday → 09:15 today. Grouped by category. Each has its ⚡ classifier line + deep insight links.
5. **Yesterday's report card** (collapsed) — yesterday's pre-market calls vs realized moves. Hit/miss/pending. Builds the trust loop on the same screen the calls live on.

### Surface 2 — Live event tab

Optimized for passive monitoring, deliberately under-promising.

- Sticky "now analyzing" lane: classifier alerts in last 15 min (⚡, no direction yet).
- Feed of completed insights for the day, newest first. Filterable by asset, category, urgency.
- Right rail: watchlist movers (>alert_threshold_pct in last hour) with most recent insight if any.
- No auto-trade prompts. CTAs stay "open in broker."
- No price recommendations between deep path stages.

### Surface 3 — EOD recap tab

- "Today's report card" — every `intraday` insight resolves at 15:30 close. Hit/miss + return_pct + 1-line "why this hit/missed" (templated from chain trace).
- "Open positions" — `short`/`medium`/`long` insights still pending, days until resolution, current realized return so far.
- "Tomorrow's setup" — pre-loaded scheduled events for tomorrow, links to "set alert" / "add to watchlist."
- Rolling stats: 7d / 30d / 90d hit rate, brier score, best and worst categories.

### Surface 4 — Asset detail (`/asset/[symbol]`)

The yesterday/now/future timeline.

```
[Header: symbol + name + live price + 1d change + watchlist star + Open in broker]
[Tabs: Insights | Chart | Events | Track Record]

INSIGHTS tab (default):
  YESTERDAY  — closed insights resolved yesterday: predicted vs realized,
               causal chain that played out, what invalidation didn't trigger.
  NOW        — active insights (horizon not ended). Per insight: direction +
               calibrated confidence, causal chain, precedent support,
               "expires {horizon_ends_at}", real-time price overlay vs
               prediction price.
  FUTURE     — scheduled events affecting this asset in next 7 days.
               Each: "RBI policy 02 May 10:00 — historically moves this
               asset ±1.4% on average over last 12 events."
```

`CHART` tab: lightweight-charts candlesticks (replaces stub), live ticks via realtime worker subscription, marker pins for past insight timestamps so user can visually inspect "what did the model say *then*."

`EVENTS` tab: all events linked to this asset, paginated, filterable.

`TRACK RECORD` tab: per-asset, per-horizon hit rate, brier score, best-recent, worst-recent.

### Surface 5 — Track Record (public, the trust artifact)

`/track-record` — accessible without login.

- Top: overall numbers. "Calibrated confidence calls: 67% hit rate over last 1,243 resolved insights. Brier 0.21."
- Calibration plot: predicted confidence (x) vs realized hit rate (y) with the perfect-calibration diagonal. Buckets ≥30 calls only.
- Filters: by category, asset class, horizon, date range.
- "Recent hits" / "Recent misses" lists with actual insight cards. Both shown. No curation.
- "Worst categories this month" — explicitly highlight where the model is bad. The single piece of UI that does the most for trust.

### Surface 6 — Watchlist + Alerts

- `/watchlist`: simple table — symbol, last alert, threshold %. Inline edit. Star icon site-wide adds/removes.
- `/alerts`: rule builder UI gets the real backend. Two alert types in v1:
  - **asset_event_alert** — notify when any insight is generated for SYMBOL with `calibrated_confidence ≥ X%`.
  - **price_threshold_alert** — notify when SYMBOL moves ±Y% from baseline (set at rule creation, recomputed daily at open).
- Defer: complex multi-condition rules.

### Surface 7 — Admin

- `/admin/sources`: ingestion adapter health, lag SLO, success rate, last 100 events per source.
- `/admin/calibration`: per-bucket hit rate, correction factor, n_resolved. Manual override (with audit log) for buckets needing intervention.
- `/admin/cost`: AI calls per day, $ spent, breakdown by stage.

### Component & file plan

```
apps/web/src/app/(app)/dashboard/page.tsx                MOD  rewrite, three tabs
apps/web/src/app/(app)/dashboard/_premarket-tab.tsx      NEW
apps/web/src/app/(app)/dashboard/_live-tab.tsx           NEW
apps/web/src/app/(app)/dashboard/_eod-tab.tsx            NEW
apps/web/src/app/(app)/asset/[symbol]/page.tsx           MOD  yesterday/now/future
apps/web/src/app/(app)/asset/[symbol]/_chart.tsx         NEW  lightweight-charts
apps/web/src/app/(app)/event/[id]/page.tsx               MOD  chain trace section
apps/web/src/app/(app)/watchlist/page.tsx                NEW
apps/web/src/app/(app)/track-record/page.tsx             NEW  public
apps/web/src/app/(app)/portfolio/page.tsx                MOD  drop SAMPLE_HOLDINGS
apps/web/src/app/(app)/alerts/page.tsx                   MOD  drop SAMPLE_HISTORY
apps/web/src/app/(app)/settings/notifications/page.tsx   NEW

apps/web/src/components/insight/conviction-card.tsx      NEW
apps/web/src/components/insight/causal-chain.tsx         NEW
apps/web/src/components/insight/precedent-strip.tsx      NEW
apps/web/src/components/insight/track-record-badge.tsx   NEW
apps/web/src/components/asset/yesterday-now-future.tsx   NEW
apps/web/src/components/asset/scheduled-events.tsx       NEW
apps/web/src/components/calendar/calendar-lane.tsx       NEW
apps/web/src/components/macro/macro-strip.tsx            NEW
apps/web/src/components/broker/open-in-broker.tsx        NEW

apps/web/src/app/admin/sources/page.tsx                  NEW
apps/web/src/app/admin/calibration/page.tsx              NEW
apps/web/src/app/admin/cost/page.tsx                     NEW

apps/web/src/hooks/use-live-price.ts                     NEW  realtime ws
apps/web/src/hooks/use-watchlist.ts                      NEW
```

### Visual language (locked)

- Dual mode (Learn/Expert) preserved everywhere — `useUiMode` exists. Conviction card text swaps based on mode.
- Disclaimer chip on every insight card preserved (mandatory).
- AI badge on every insight card preserved (mandatory).
- Color: green/red used **only** for realized outcomes (hit/miss). Direction predictions use up/down arrows + neutral text color, never green/red. Prevents the page from looking like buy/sell signals.

### Explicit non-goals for v1

Mobile native apps; chat with the model; social features (follow / public watchlists); user-facing backtesting UI (admin-only); Hindi/Tamil localization.

---

## 6. Notifications, alerts, evaluation engine

`packages/notifications` + new `alert-evaluator` job in `apps/api`.

### Two distinct concepts (do not conflate)

- **System events** — fired by the platform on its own schedule. Not user-configurable.
- **User alerts** — explicit rules the user creates.

Both flow through the same delivery layer; trigger sources differ.

### System events

| Trigger | Fired by | Channel default |
|---|---|---|
| ⚡ classifier flagged breaking | fast-path stage F3 | push only |
| 📊 deep insight ready for watchlist asset | deep-path stage D5 | push + in-app |
| 📅 scheduled event T-30 reminder | cron T-30m | push (opt-in) |
| 📰 daily pre-market briefing | cron 07:00 IST | push + email |
| 📋 EOD report card | cron 15:35 IST | push + email |
| 🎯 outcome resolved (hit/miss for *your* watchlist insight) | outcome-tracker | in-app only |

### User alert rule shapes (v1)

- `asset_event_alert(symbol, min_confidence)` — fires when any new insight on `symbol` has `calibrated_confidence >= min_confidence`.
- `price_threshold_alert(symbol, direction, pct, baseline)` — fires when latest price crosses ±pct from baseline.

### The alert-evaluator job

`apps/api/src/jobs/alert-evaluator.ts`. Does NOT poll rules. Hooks into events:

```
deep insight inserted          ─────┐
realtime price tick (debounced) ────┤──▶ alert-evaluator.evaluate(trigger)
event classification completed ─────┘            │
                                                  ▼
                              find matching rules in alert_rules
                              respect cooldown (per-rule cooldown_seconds)
                              for each match:
                                 → notifications.send(user, rule.channels, payload)
                                 → write alert_history row
```

**Trigger plumbing.** Insights and `event_classifications` writes go through a tRPC mutation that publishes Redis event `alerts:trigger` with `{type, payload}`. The evaluator subscribes. Realtime worker publishes price-cross events to Redis stream `prices:crossings` whenever a price crosses a watched threshold (computed from a Redis-cached set of active price rules updated when rules change).

**Cooldowns.** Per rule, default 30 minutes; user-configurable. Implemented as Redis SETEX `alert:cooldown:{rule_id}`.

**Backpressure.** If a single event causes >50 user alerts to fire, queue surplus through QStash with rate-limit so we don't blow Resend / web push quotas.

### Delivery transports (`packages/notifications`)

```ts
interface NotificationChannel {
  name: "web_push" | "email" | "telegram" | "in_app";
  send(user: User, payload: NotificationPayload): Promise<DeliveryResult>;
}
```

**Web push** — `web-push` lib; VAPID keys generated at build (`VAPID_PUBLIC_KEY` web env, `VAPID_PRIVATE_KEY` + `VAPID_SUBJECT` api env). Service worker `apps/web/public/sw.js` handles push; click opens `/event/[id]` or `/asset/[symbol]`. Permission asked once during onboarding, nudged after first watchlist add.

**Email (Resend).** Templates `pre-market-briefing.html`, `eod-recap.html`, `alert-fired.html` in `packages/notifications/templates/` using React Email. Sender `briefing@marketpulse.app`. DKIM/SPF set during DNS step.

**Telegram.** Bot `@MarketPulseBot`. User connects via `/start <user_id_token>` deep link from `/settings/notifications`. Stores `telegram_chat_id` on user row.

**In-app.** Existing `notifications` table + tRPC; just hook delivery to write a row.

### Notification payload shape

```ts
interface NotificationPayload {
  type: "classifier_alert" | "deep_insight" | "scheduled_reminder"
       | "premarket" | "eod" | "outcome_resolved"
       | "user_alert_asset_event" | "user_alert_price";
  title: string;            // ≤60 chars push-safe
  body: string;             // ≤180 chars push-safe
  url: string;              // /asset/RELIANCE?from=push
  data?: {
    symbol?: string;
    insightId?: string;
    eventId?: string;
    direction?: "up" | "down" | "unclear";
    confidence?: number;
    horizon?: string;
  };
  channels: ("web_push" | "email" | "telegram" | "in_app")[];
  ruleId?: string;          // user_alert_* only
  cooldownKey?: string;
}
```

### Per-user channel preferences

`/settings/notifications` writes to `users.notification_prefs` (jsonb):

```json
{
  "premarket":          ["web_push", "email"],
  "eod":                ["email"],
  "deep_insight":       ["web_push", "in_app"],
  "classifier_alert":   ["web_push"],
  "scheduled_reminder": ["web_push"],
  "outcome_resolved":   ["in_app"],
  "user_alerts":        ["web_push", "telegram"],
  "quiet_hours":        { "start": "22:30", "end": "06:30", "tz": "Asia/Kolkata", "exempt": ["classifier_alert"] }
}
```

Quiet hours respected for all channels except classifier alerts on breaking-tier events (opt-in default off).

### Anti-spam guards

1. Global cap: max 8 push/user/day for system events. Surplus collapsed into a single `📬 5 more insights today` digest at 09:00.
2. Per-asset cap: max 3 push/asset/user/day. Excess → in-app only.
3. Watchlist size warning at >25 assets.
4. Mute switch: every push includes "Mute SYMBOL for 24h" inline action; sets a Redis SETEX consulted by the evaluator.

### Failure handling

- Web push 410 Gone → delete subscription row.
- Email hard bounce → mark `email_bounced=true`, fall back to in-app, surface settings banner.
- Telegram chat blocked → clear `telegram_chat_id`, surface reconnect prompt.
- All channels fail → write to `notifications` table anyway (in-app is the floor).

### What gets removed/replaced

- `apps/web/.../alerts/page.tsx` `SAMPLE_HISTORY` → real `alert_history` query.
- Existing tRPC `alerts.create` already persists rules but doesn't fire — wired to evaluator.

---

## 7. Outcome tracking, calibration, broker deep-link bridge

Three independent subsystems that all live "after the prediction."

### 7A. Outcome tracking — the closed feedback loop

`packages/outcome-tracker`. Pure functions + scheduled job.

**`resolve-outcomes` job** (QStash schedule `*/15 * * * *`):

```
1. Query outcomes WHERE resolved_at IS NULL AND horizon_ends_at <= now()
2. For each pending outcome:
     - Look up asset price at horizon_ends_at (close price for that bar).
     - return_pct = (price_at_horizon - price_at_prediction) / price_at_prediction
     - realized_direction:
         |return_pct| < 0.3% → "flat"
         return_pct > 0      → "up"
         return_pct < 0      → "down"
     - hit = (predicted_direction == realized_direction).
       If predicted_direction == "unclear": hit = (realized_direction == "flat").
     - UPDATE outcomes set price_at_horizon, realized_direction, hit, return_pct,
                            resolved_at, resolution_source.
3. Trigger calibration recompute for affected bucket(s).
4. Trigger system event "outcome_resolved" → notification layer (in-app only).
```

**Price source priority** (`resolution_source` field):

1. `nse` — NSE official close (India equities, indices).
2. `finnhub` — backup for indices/global.
3. `cached` — last realtime worker tick within ±60s of horizon_ends_at (crypto/24h markets).

**Horizon end times by asset class:**

| asset_class | intraday | short | medium | long |
|---|---|---|---|---|
| equity, index | same day 15:30 IST | T+5 td @ 15:30 | T+20 td @ 15:30 | T+90 td @ 15:30 |
| fx | same day 23:00 IST | T+5d @ 23:00 | T+20d | T+90d |
| commodity | same day 23:30 IST | T+5d | T+20d | T+90d |

Trading-day math uses `nse_trading_calendar` (seeded for 2026–2027).

**Edge cases.**

- Asset stops trading before horizon (delisting, suspension): `hit = NULL`, `resolution_source = "halted"`. Excluded from calibration.
- Asset hits invalidation condition before horizon: outcome resolves at horizon as planned (we measure what we predicted). The invalidation note shows alongside in UI.
- Corporate actions (split, dividend): `price_at_horizon` is split-adjusted via NSE bhavcopy adjustment factor.

### 7B. Calibration — turning the loop into model improvement

`packages/prediction-engine/src/calibrator.ts`.

**Bucket update** (after each outcome resolves):

```ts
function recomputeBucket(bucketKey: string) {
  const rows = await db.outcomes
    .join(insights)
    .where(...bucketFilter)
    .where(resolved_at >= now - 90d)
    .limit(200)
    .orderBy(resolved_at desc);

  const n = rows.length;
  const hits = rows.filter(r => r.hit).length;
  const hit_rate = n ? hits / n : 0;

  const brier = mean(rows.map(r => (r.confidence - (r.hit ? 1 : 0)) ** 2));

  const avg_confidence = mean(rows.map(r => r.confidence));
  const correction = avg_confidence > 0
    ? clamp((hit_rate + 2) / (avg_confidence * n + 4), 0.4, 1.4)
    : 1.0;

  await db.model_calibration.upsert({
    bucket_key, n_predictions, n_resolved: n, n_hits: hits,
    hit_rate, brier_score: brier, confidence_correction: correction,
    last_updated: now,
  });
}
```

The Beta(2, 2) prior in the correction formula prevents wild swings on small n.

**Confidence correction applied at predict time** (Stage D4): `n_resolved >= 30` → `calibrated = raw × correction` clamped 0.05–0.95; else `calibrated = raw × 0.7`. The model gets better without prompt edits — after 100 RBI/banks/short outcomes, an overconfident model auto-deflates toward honesty in that bucket.

**Calibration plot** (the `/track-record` art): bin resolved outcomes into 10 confidence deciles. For each bin, plot actual hit rate vs perfect-calibration diagonal. Closer curve = more honest confidence.

**Drift alarms.**

- Bucket 7d hit_rate < 30d hit_rate by ≥15pp: admin notification (`/admin/calibration` flags it).
- Overall Brier > 0.30 over last 7d: admin notification. Forces a manual look at whether news regime has shifted.

### 7C. Broker deep-link bridge

`apps/web/src/components/broker/open-in-broker.tsx` + `packages/brokers/deep-link.ts`. We never place orders; we hand off the user with the symbol pre-loaded.

**Click logic.**

1. Read `users.preferred_broker`. If user has an active connection, deep-link there. Else show 4-icon picker.

**Per-broker URL patterns** (verify each on real device pre-launch):

| Broker | Mobile (Android scheme) | iOS / web fallback |
|---|---|---|
| Zerodha Kite | `kite://stocks/{exchange}/{symbol}` | `https://kite.zerodha.com/chart/web/ciq/{exchange}/{symbol}` |
| Groww | `groww://stocks/{symbol}` | `https://groww.in/stocks/{slug}` |
| Upstox Pro | `upstox://stock?symbol={symbol}&exchange={exchange}` | `https://pro.upstox.com/equity/{exchange}/{symbol}` |
| Angel One | `smartapi://stock?symbol={symbol}` | `https://www.angelone.in/stocks/{slug}` |

Per-broker slug formats codified in lookup table seeded into `brokers` reference data.

**Click handling.**

1. Detect platform (UA: Android, iOS, desktop).
2. Build URL per platform.
3. Mobile: `window.location.href = scheme_url`. After 800ms, if document still has focus → fall back to web URL (broker app not installed). Standard universal-link fallback dance.
4. Desktop: open web URL in new tab.
5. Fire analytics: `broker_handoff_clicked` with `{broker, symbol, source}` (your conversion funnel).

**Safety.** Never prefill order quantity, price, or side. Hand off the chart/symbol page, not an order ticket. Disclaimer chip stays visible: *"Opens your broker. We don't place orders. Your money, your call."*

**No-broker-connected state.** Show "Add broker in 30s" link to `/settings/broker`. After 3 dismissals, stop nagging; show generic "open in browser" only.

---

## 8. Realtime, charts, performance, security & RLS

### 8A. Realtime — wiring `apps/realtime` to web

**Server (mostly already exists).** Bun WS pulls Finnhub, polls Yahoo/CoinGecko fallback. For India equities add NSE iSocket (licensed proxy if available; else 5-second polling of NSE quote endpoint with anti-block headers). Per asset: `lastPrice`, `lastUpdate`, `bidAsk` where available, `dayChange`, `dayChangePct`. Outbound channels: `prices.{symbol}` and authenticated multiplex `prices.watchlist.{user_id}`.

**Auth on WS.** Client sends Supabase JWT in upgrade header. Worker validates against Supabase JWKS once, caches user_id for the connection. Anonymous connections allowed but only for `tier == 1` assets (top universe) to stop random scrapers.

**Client.** New `apps/web/src/hooks/use-live-price.ts` — single shared WS connection per browser tab via context provider; multiplex subscribe/unsubscribe per asset as components mount/unmount. Reconnect with exponential backoff (1s → 30s cap). Fallback: 3 failures in 30s → `/api/prices?symbols=...` long-poll every 5s with subtle "delayed" indicator. Cache last tick in sessionStorage so chart shows something on tab reopen.

**Chart data path.** Historical bars: tRPC `prices.getBars({symbol, interval, range})`. API caches NSE bhavcopy + intraday 1-min bars in Postgres `price_bars` table. 12-hour Redis cache on top. Live ticks: realtime worker pushes 1-second aggregates onto `prices.{symbol}` channel; chart appends to rightmost candle.

### 8B. Charts — `lightweight-charts` wired properly

New: `apps/web/src/app/(app)/asset/[symbol]/_chart.tsx`. Library v4 (already in package.json). Initial render: 90 trading days of daily bars, fetched server-side and streamed. Intervals: 1D / 1W / 1M / 3M / 1Y / Max. Server returns appropriate granularity.

Markers on chart for past insight timestamps: ⬆ green pin = predicted up (resolved hit); ⬇ red pin = predicted down (resolved hit); ◯ gray pin = predicted, unresolved or missed. Click pin → drawer with that insight's full chain trace. Volume histogram below. Keyboard shortcuts: `[` / `]` to step through markers chronologically.

**Performance.** Chart container `next/dynamic` with `ssr: false`. Bars memoized in IndexedDB by `(symbol, interval, range)`.

**Deletion.** Remove legacy `apps/web/src/components/widgets/price-chart-widget.tsx`.

### 8C. Performance budgets

| Surface | Metric | Budget |
|---|---|---|
| Pre-market dashboard | LCP on 4G | < 2.5s |
| Pre-market dashboard | TTI | < 3.5s |
| Asset detail page | LCP | < 2.0s |
| Asset detail (chart tab) | First chart render | < 800ms after route entry |
| API: `dashboard.premarket` tRPC | p95 | < 350ms |
| API: `insights.byAsset` tRPC | p95 | < 250ms |
| API: `prices.getBars` tRPC | p95 | < 400ms cached / < 1.2s cold |
| Insight generation deep path | p95 end-to-end | < 30s |
| Push notification fan-out (1 event → N users) | p95 | < 5s for N ≤ 1000 |

**How we hit them.**

1. RSC by default. Every dashboard tab is a Server Component fetching tRPC server-side. No client waterfall.
2. Tier-1 cache hierarchy: edge cache (Vercel SWR 5min) on public pages; Redis tRPC results keyed by `{procedure, args_hash, user_tier}` — 30s for dashboard summaries, 5min for asset detail, 12h for chart bars; Postgres indexed for hot queries; existing 15-min insight cache stays.
3. Streaming where appropriate. Hero streams first; insight cards stream as they hydrate.
4. Image budget: SVG everywhere except OG images. OG generated via Next.js OG runtime, edge-cached.
5. Bundle budget: dashboard route ≤ 90KB JS gzipped (excl. shared chunks). Asset detail with chart ≤ 140KB gzipped (chart dynamic-imported, ≤ 90KB initial). CI step: `next build` + `next-bundle-analyzer` JSON parsed; budget violations fail CI.
6. Cold start (Vercel): narrow dependency trees in API; bundle analyzer for the API too.

**Load test before launch.** k6 hitting `/dashboard`, `/asset/RELIANCE`, `/track-record`, `/api/trpc/dashboard.premarket` at 50 RPS for 5 min from a single region. Pass = no 5xx, p95 within budgets.

### 8D. Security & RLS

**Threat model (one paragraph).** We hold (a) Supabase user data, (b) encrypted broker credentials, (c) AI predictions exposed publicly via `/track-record`. Highest-risk asset = encrypted broker creds. Compromise scenarios: leaked API keys (env exfil), SQL injection via tRPC (mitigated by Drizzle parameterization), RLS bypass (mitigated by enforced policies + verify script), session hijack (mitigated by Supabase auth defaults).

**Auth.** Supabase JWT is the single source of truth. API verifies on every protected procedure. Service role key never exposed to web app. Realtime worker validates JWT against JWKS; caches public key 1h.

**RLS policies (every user-scoped table).**

```
watchlists:            user_id = auth.uid()
push_subscriptions:    user_id = auth.uid()
alert_rules:           user_id = auth.uid()  (existing)
alert_history:         user_id = auth.uid()  (existing)
notifications:         user_id = auth.uid()  (existing)
broker_connections:    user_id = auth.uid()  (existing)
broker_holdings_cache: user_id = auth.uid()  via connection_id (existing)

System-owned (no direct table access; tRPC + service role only):
  insights, events, event_classifications, prediction_chains,
  outcomes, model_calibration, assets, price_bars, ingestion_runs,
  nse_trading_calendar, audit_log

Public-aggregated read (via dedicated functions, not tables):
  /track-record aggregations
```

Every new table gets `enable row level security; alter table … force row level security;`. Existing `verify-migration` script extended to assert RLS on all new user-scoped tables.

**Service-role discipline.** API uses service role only for: ingestion writes, prediction-engine writes, outcome resolver writes, calibration writes. Never for anything touching user data. Lint rule (custom eslint plugin or grep CI) flags service-role usage in tRPC procedures touching user-scoped tables. Trip = build fail.

**Broker creds.** Existing AES-256-GCM with `BROKER_ENCRYPTION_KEY` is sound. Add: key version field on encrypted rows for future rotation. Decryption in a single helper module with one entry point. Credentials never logged, never returned over tRPC, never stored in Redis.

**Headers (`next.config.ts`).**

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-{nonce}';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https://*.supabase.co;
  connect-src 'self' https://*.supabase.co
              wss://realtime.marketpulse.app
              https://api.marketpulse.app
              https://*.upstash.io;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

**Rate limits.** Existing per-tier middleware applied to: AI insight lookups (60/h Free, 600/h Plus), tRPC mutations (60/min/user), broker handshake (10/min/user). 429 includes `Retry-After`. Public unauthenticated `/track-record` API: 100/min/IP.

**Webhook signing.** QStash signing already in place (`QSTASH_CURRENT_SIGNING_KEY` / `QSTASH_NEXT_SIGNING_KEY`); every job route verifies. No internal endpoints unauthenticated.

**Secret hygiene.** Keys in Vercel env + local `.env`. CI step grep-asserts no `sk_`, `xoxb-`, `AKIA`, `AIza`, `pk_live` etc. in committed files.

**Logging discipline.** Insight chain trace logged into `prediction_chains.stages[]` (Postgres jsonb), not stdout. User identifiers in logs use `user_id` uuid, never email. Sentry breadcrumbs PII-filter on email, phone, broker-cred field names.

**Audit log.** `audit_log` table (§2). Writes from broker connect/disconnect, calibration manual override, admin actions. Read access admin-only.

---

## 9. Testing, observability, rollout, timeline

### 9A. Testing strategy

| Package | What we test | Tool | Bar |
|---|---|---|---|
| `prediction-engine` | classifier output shape, deep reasoner JSON validation, calibrator math edge cases, forbidden-word guard | Vitest unit + recorded fixtures | 90% line cov |
| `outcome-tracker` | trading-day arithmetic (NSE holidays), flat-band threshold, split adjustment, halted asset handling | Vitest unit | 95% line cov |
| `ingestion` | each adapter's `parse()` against 5 recorded source payloads (golden fixtures), dedup hash collision | Vitest unit | every adapter |
| `notifications` | template rendering, channel routing, quiet-hours math, anti-spam caps | Vitest unit | 85% |
| `db` | RLS policies via Supabase test harness — assert user A cannot read user B's watchlist/alerts/holdings | Postgres integration | every user-scoped table |
| `brokers` | URL builders for all 4 brokers × 4 platforms × 5 symbols matrix; encryption round-trip | Vitest unit | 100% URL builder cov |
| `apps/api` | tRPC procedure auth boundary tests; QStash webhook signature verification; ingestion job idempotency | Vitest integration | every tRPC procedure asserts auth |
| `apps/web` | E2E happy paths only: signup → onboarding → dashboard → asset detail → broker handoff click; alert create → fire → notification appears | Playwright | 5 flows green pre-launch |

**Two most important tests.**

1. **End-to-end "phantom event" test.** Daily CI inserts a synthetic event into staging DB, lets the full pipeline run, asserts within 60s: classified, deep insight generated, outcome scheduled, alert delivered to a synthetic test user's in-app inbox.
2. **RLS sanity sweep.** Pre-deploy migration check: spin two test users, write data as both, attempt cross-reads from anon JWT context on every user-scoped table. Any leak fails the deploy.

**Backtest harness (developer-facing).** Script `packages/prediction-engine/src/scripts/backtest.ts` replays historical events through the deep reasoner with retrieval restricted to events occurring BEFORE the predicted event (no time-leak). CSV output: `event_id, predicted_direction, calibrated_confidence, realized_direction, hit, return_pct`. Used to sanity-check before launch (≥60% raw hit rate on Tier-1 categories or we don't ship), tune correction prior, catch regressions on prompt changes.

### 9B. Observability

**Structured logging.** All services log JSON via `pino`. Fields: `service`, `event`, `user_id`, `request_id`, `latency_ms`, `model`, `cost_usd`, `cache_hit`. No prompts, no PII, no broker creds. Vercel + Render → Sentry breadcrumbs.

**Sentry** (promote from optional to required). Both web and api. Source maps in CI. Release tagged with git SHA. Alerts: any 5xx > 1% over 5 min; unhandled exception in prediction-engine.

**Custom metrics** (Postgres `metrics` table or Upstash counters; Prometheus is overkill v1).

| Metric | Purpose |
|---|---|
| `events_ingested_total{source}` | spot dead source |
| `ingestion_lag_seconds{source}` p50/p95 | speed-edge SLO |
| `classifier_latency_ms` p50/p95 | fast-path drift |
| `deep_path_latency_ms` p50/p95 | slow-path drift |
| `prediction_cost_usd_total` daily | budget guard |
| `outcomes_resolved_total` daily | trust loop alive |
| `bucket_hit_rate{bucket}` | drift detection |
| `notifications_sent_total{channel,type}` | spam guard verification |
| `alert_rules_active_total` | engagement |
| `broker_handoff_clicked_total{broker}` | conversion funnel |

**Dashboards.** `/admin/cost` page (§5) shows the metrics + per-day totals. UptimeRobot pings `/health` (api) + `/` (web) + realtime worker every 5 min. SMS to founder.

**Drift alerts.** Bucket 7d vs 30d hit_rate divergence ≥15pp → admin notification. Brier > 0.30 over 7d → admin notification. Source unhealthy 3 consecutive runs → admin notification.

### 9C. Rollout plan

**Pre-launch gates (all must pass).**

1. All §9A tests green in CI.
2. `verify-migration` RLS sweep clean.
3. Backtest hit rate ≥ 60% on Tier-1 categories over last 60 days of historical events.
4. k6 load test passes §8C budgets at 50 RPS.
5. Sentry connected, source maps live.
6. All four broker deep-link URLs verified manually on real Android + iOS devices.
7. Push notification end-to-end on Chrome desktop, Chrome Android, Safari iOS (Safari iOS PWA push requires home-screen install — flagged in onboarding copy).
8. DPDP Act 2023 compliance: data deletion endpoint live (`/settings/account/delete`), retention policy on `events.raw_payload` ≤ 365 days, privacy policy reflects exact data collected.
9. All `SAMPLE_*` constants deleted; `next.config.ts` `ignoreBuildErrors: false`.

**Phase 1 — Closed alpha (Weeks 11–12).** 20 hand-picked users + traders. Feature flag `MARKETPULSE_ALPHA=true` gates new dashboard; old dashboard reachable as fallback. Daily self-standup: review hits/misses, source health, cost. Pre-market briefing email runs only to alpha users.

**Phase 2 — Open soft-launch (Week 13).** Public signup opens; no marketing push. Twitter/X + 1–2 Indian fintech subreddits. Cap signups at 500. Track-record page goes public on day 1. Pre-market briefing email opt-in default ON during onboarding.

**Phase 3 — Public launch (Week 14).** Lift signup cap. Founder marketing push. Switch CSP from `report-only` to `enforce` if not already. Enable Telegram bot.

**Phase 4 — Post-launch month 1.** Weekly: review every prediction class with hit_rate < 50%; adjust prompt or remove from Tier-1. Monthly: publish public Track Record Report on blog.

**Kill switches.**

- `FEATURE_FLAGS.deep_reasoner_enabled=false` → fast classifier still runs; deep path skipped; UI shows "fast analysis" badge.
- `FEATURE_FLAGS.notifications_enabled=false` → all push/email/telegram suppressed; in-app still writes.
- `FEATURE_FLAGS.public_track_record=false` → hide `/track-record`. Default OFF.
- `FEATURE_FLAGS.realtime_enabled=false` → fall back to polled prices.

Each flag is a row in `feature_flags` table cached in Redis (30s TTL); toggleable from `/admin`.

### 9D. Timeline (8–12 weeks engineering, +2 weeks rollout)

| Wk | Focus | Concretely shipped |
|---|---|---|
| 1 | Schema + migrations | All §2 tables migrated; `verify-migration` extended; backfill confidence columns |
| 2 | Prediction engine skeleton | `packages/prediction-engine` created; fast classifier wired to existing GDELT events; new tRPC for `event_classifications` |
| 3 | Deep reasoner + calibrator | Multi-stage chain end-to-end on staging; calibration math + admin override; `prediction_chains` populated |
| 4 | Outcome tracker + resolver job | `resolve-outcomes` running every 15min; trading-day calendar seeded; calibration recompute triggers |
| 5 | Ingestion expansion (Tier 1 + 2) | NewsAPI, GNews, Marketaux, NSE/BSE filings, SEBI, RBI adapters live with golden fixtures |
| 6 | Surface — pre-market dashboard | New dashboard layout, three tabs, conviction cards, calendar lane, macro strip; `/admin/sources` live |
| 7 | Surface — asset detail + chart | `/asset/[symbol]` redesign; lightweight-charts wired with markers; realtime ws subscription hook |
| 8 | Notifications layer | Web push end-to-end; Resend email templates; in-app inbox; alert evaluator hooked to triggers |
| 9 | Watchlist + alerts UI; broker deep-link bridge | `/watchlist`, alerts UI wired to backend, broker URL builders + button on every conviction card |
| 10 | Track-record page; admin dashboards | `/track-record` public with calibration plot; `/admin/calibration`, `/admin/cost` |
| 11 | Closed alpha | 20 users; bug-fix loop; calibration tuning; backtest-validated Tier-1 only |
| 12 | Hardening | Load test pass; Sentry tightening; DPDP review; final RLS sweep; cleanup of legacy files |
| 13 | Soft launch | 500-user cap; marketing-light; track-record public from day 1 |
| 14 | Public launch | Cap lifted; Telegram bot enabled; first public Track Record Report |

**Highest-risk weeks: 5–7** (UI redesign + chart wiring + 8 new ingestion adapters in parallel). Mitigation: Tier-3 ingestion (Reddit, Stocktwits, Twitter) explicitly deferable past launch.

**Explicitly deferred past v1:** mobile native apps; Hindi/Tamil localization; paid tier flow; user-facing backtesting UI; multi-condition alerts; Bloomberg/Reuters wires; TradingView ingestion; in-app order placement.

---

## Appendix A — Open questions for implementation phase

(Things the spec deliberately leaves to the writing-plans / implementation phase to settle in code.)

1. Embedding model for retrieval (Stage D1): pgvector + OpenAI `text-embedding-3-small` vs. local Sentence-Transformers. Cost vs. cold-start tradeoff. Decide in Week 3.
2. Scheduled-event reminder fan-out throttling: if 1000 users have RBI policy in their watchlist, do we send 1000 push notifications at T-30 simultaneously or stagger? Decide in Week 8.
3. `/track-record` cache strategy: every confirmed outcome invalidates the page. Decide whether to ISR-revalidate per outcome or batch every 5 min.
4. Realtime worker autoscaling on Render Free is non-existent. If concurrent WS connections >500, do we shard the worker or move to Fly.io? Defer until alpha shows real numbers.
5. Telegram bot ToS for "broadcasting market predictions" — confirm with Telegram T&Cs before launch.

## Appendix B — Reference docs

- Existing pre-pivot launch checklist: `docs/LAUNCH_CHECKLIST.md`
- Existing deploy runbook: `docs/DEPLOY.md`
- Pivot spec PDF (the prior pivot, partially superseded by this design): `C:\Users\hetes\Downloads\MARKETPULSE PIVOT SPEC.pdf`
- Provisioned credentials list: project memory `reference_credentials.md`

## Appendix C — Decision log (for future Claudes resuming this work)

- 2026-05-01: Goal reframed from "100% accurate predictions" to "calibrated confidence + verifiable track record." User accepted reframe.
- 2026-05-01: Universe locked to India equities + Indian indices + INR/USD + Brent/WTI + gold. Drops the prior 94-asset US/crypto universe.
- 2026-05-01: Pre-market briefing chosen as primary daily ritual; live and EOD are tabs.
- 2026-05-01: Two-path prediction (fast classifier + deep reasoner) chosen over single-shot or model-ensemble.
- 2026-05-01: Track record made fully public from day 1 — explicitly chose maximum transparency over caution.
- 2026-05-01: Approach A (extend existing branch) chosen over restart or hybrid service split. Module boundaries set so option C is a one-week refactor away if needed later.

### Reconciliations applied during Plan 01 implementation

- **Migration number is `0002`** (not `0003` as Section 2 / 9D state). Existing applied migrations are `0000` and `0001`.
- **No new `watchlists` table.** Existing schema has `watchlists` (named lists, one row per list) + `watchlist_items` (the symbols). Plan 01 adds `alert_threshold_pct` to `watchlist_items` instead. The spec's design intent (per-user, per-symbol alert threshold) is fully met.
- **No new `users.notification_prefs` column.** Existing `user_preferences.notification_preferences` jsonb already holds channel/quiet-hour prefs. Plan 01 extends the TS type to cover the new notification types from §6.
