import { db, schema } from "@marketpulse/db";
import { process as runPredictionEngine } from "@marketpulse/prediction-engine";

export type Severity = "low" | "medium" | "high" | "critical";

export interface RawEvent {
  source: string;
  sourceId: string;
  title: string;
  summary: string | null;
  url: string | null;
  occurredAt: Date;
  regions: string[];
  categories: string[];
  severity: Severity;
  rawPayload: Record<string, unknown>;
}

export interface IngestSummary {
  fetched: number;
  inserted: number;
  skipped: number;
  predictions: { ok: number; failed: number };
}

export async function insertAndTrigger(events: RawEvent[]): Promise<IngestSummary> {
  let inserted = 0;
  let skipped = 0;
  const freshIds: string[] = [];

  for (const e of events) {
    const result = await db
      .insert(schema.events)
      .values({
        source: e.source,
        sourceId: e.sourceId,
        title: e.title,
        summary: e.summary,
        url: e.url,
        regions: e.regions,
        categories: e.categories,
        severity: e.severity,
        rawPayload: e.rawPayload,
        occurredAt: e.occurredAt,
      })
      .onConflictDoNothing({ target: [schema.events.source, schema.events.sourceId] })
      .returning({ id: schema.events.id });
    if (result.length > 0) {
      inserted++;
      if (result[0]?.id) freshIds.push(result[0].id);
    } else {
      skipped++;
    }
  }

  let pe_ok = 0;
  let pe_fail = 0;
  if (freshIds.length > 0) {
    const settled = await Promise.allSettled(freshIds.map((id) => runPredictionEngine(id)));
    for (const r of settled) {
      if (r.status === "fulfilled") pe_ok++;
      else {
        pe_fail++;
        console.error("[ingest] prediction failed:", r.reason instanceof Error ? r.reason.message : r.reason);
      }
    }
  }

  return { fetched: events.length, inserted, skipped, predictions: { ok: pe_ok, failed: pe_fail } };
}

export async function fetchWithRetry(url: string, init?: RequestInit, attempts = 3, timeoutMs = 30_000): Promise<Response | null> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const ac = new AbortController();
    const tid = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "User-Agent": "MarketPulse/1.0 (events ingestion)", ...(init?.headers ?? {}) },
        signal: ac.signal,
      });
      clearTimeout(tid);
      return res;
    } catch (err) {
      clearTimeout(tid);
      if (attempt === attempts) {
        console.warn(`[fetch] ${url.slice(0, 80)} failed after ${attempts}: ${err instanceof Error ? err.message : err}`);
        return null;
      }
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  return null;
}

const INDIA_KEYWORDS = [
  "india", "indian", "rupee", "rbi", "sebi", "nifty", "sensex", "nse", "bse",
  "modi", "delhi", "mumbai", "reliance", "tata", "infosys", "tcs", "wipro",
  "hdfc", "icici", "adani", "ambani", "ongc", "hindalco", "maruti",
];

export function inferIndiaRelevance(title: string, summary?: string | null): boolean {
  const t = `${title} ${summary ?? ""}`.toLowerCase();
  return INDIA_KEYWORDS.some((k) => t.includes(k));
}

export function inferCategories(title: string, summary?: string | null): string[] {
  const t = `${title} ${summary ?? ""}`.toLowerCase();
  const cats: string[] = [];
  if (/\b(rbi|repo rate|inflation|cpi|gdp|pmi|fomc|fed)\b/.test(t)) cats.push("macro");
  if (/\b(earnings|quarterly|results|guidance|profit)\b/.test(t)) cats.push("earnings");
  if (/\b(sebi|regulation|circular|order|ban|fine)\b/.test(t)) cats.push("regulatory");
  if (/\b(crude|oil|opec|brent|gas)\b/.test(t)) cats.push("commodity");
  if (/\b(war|attack|sanction|tension|geopolit|israel|iran|hormuz)\b/.test(t)) cats.push("geopolitical");
  if (/\b(merger|acquisition|ipo|listing|dividend|split|bonus)\b/.test(t)) cats.push("corp_action");
  if (/\b(rupee|inr|usd|currency|forex)\b/.test(t)) cats.push("currency");
  return cats.length > 0 ? cats : ["macro"];
}

export function inferSeverity(title: string): Severity {
  const t = title.toLowerCase();
  if (/\b(breaking|crash|war|attack|emergency|halt|crisis)\b/.test(t)) return "critical";
  if (/\b(rate (cut|hike)|results|earnings|policy|sanction)\b/.test(t)) return "high";
  return "medium";
}
