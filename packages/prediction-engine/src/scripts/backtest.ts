/**
 * Backtest harness (spec §9A).
 *
 * v1 mode: read-only. Reads resolved outcomes from the database and computes
 * hit-rate + Brier score by (category, asset_class, horizon). Outputs CSV to
 * stdout. The launch gate (§9C): hit_rate >= 60% on Tier-1 categories over
 * the last 60 days.
 *
 * --replay mode (TODO): runs the prediction engine over historical events with
 * retrieval restricted to events occurring BEFORE each event (no time-leak).
 * Deferred — costs ~$0.05–0.15/event.
 *
 * Usage:
 *   tsx packages/prediction-engine/src/scripts/backtest.ts
 *   tsx packages/prediction-engine/src/scripts/backtest.ts --days=60 --tier1-only
 */
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";

export interface BacktestRow {
  event_id: string;
  insight_id: string;
  symbol: string;
  category: string | null;
  asset_class: string | null;
  predicted_direction: string;
  predicted_horizon: string | null;
  raw_confidence: number | null;
  calibrated_confidence: number | null;
  realized_direction: string | null;
  hit: boolean | null;
  return_pct: number | null;
  resolved_at: string | null;
}

export interface BucketStats {
  bucketKey: string;
  category: string;
  assetClass: string;
  horizon: string;
  n: number;
  hits: number;
  hitRate: number;
  brier: number;
  avgConfidence: number;
}

const TIER1_CATEGORIES = new Set([
  "macro",
  "monetary",
  "regulatory",
  "earnings",
  "commodity",
  "geopolitical",
]);

export function computeBucketStats(rows: BacktestRow[]): BucketStats[] {
  const buckets = new Map<string, BacktestRow[]>();
  for (const r of rows) {
    if (r.hit === null) continue; // skip halted
    const cat = r.category ?? "unknown";
    const asset = r.asset_class ?? "unknown";
    const horizon = r.predicted_horizon ?? "unknown";
    const key = `${cat}:${asset}:${horizon}`;
    const arr = buckets.get(key) ?? [];
    arr.push(r);
    buckets.set(key, arr);
  }
  const out: BucketStats[] = [];
  for (const [key, list] of buckets) {
    const [cat, asset, horizon] = key.split(":");
    const n = list.length;
    const hits = list.filter((r) => r.hit === true).length;
    const sumBrier = list.reduce((sum, r) => {
      const conf = r.calibrated_confidence ?? r.raw_confidence ?? 0;
      const realized = r.hit ? 1 : 0;
      return sum + (Number(conf) - realized) ** 2;
    }, 0);
    const sumConf = list.reduce((sum, r) => sum + Number(r.calibrated_confidence ?? r.raw_confidence ?? 0), 0);
    out.push({
      bucketKey: key,
      category: cat ?? "unknown",
      assetClass: asset ?? "unknown",
      horizon: horizon ?? "unknown",
      n,
      hits,
      hitRate: n > 0 ? hits / n : 0,
      brier: n > 0 ? sumBrier / n : 0,
      avgConfidence: n > 0 ? sumConf / n : 0,
    });
  }
  return out.sort((a, b) => b.n - a.n);
}

export function tier1HitRate(stats: BucketStats[]): { n: number; hits: number; hitRate: number } {
  let n = 0;
  let hits = 0;
  for (const s of stats) {
    if (!TIER1_CATEGORIES.has(s.category)) continue;
    n += s.n;
    hits += s.hits;
  }
  return { n, hits, hitRate: n > 0 ? hits / n : 0 };
}

export function csvHeader(): string {
  return [
    "event_id",
    "insight_id",
    "symbol",
    "category",
    "asset_class",
    "predicted_direction",
    "predicted_horizon",
    "raw_confidence",
    "calibrated_confidence",
    "realized_direction",
    "hit",
    "return_pct",
    "resolved_at",
  ].join(",");
}

function escape(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function csvRow(r: BacktestRow): string {
  return [
    r.event_id, r.insight_id, r.symbol, r.category, r.asset_class,
    r.predicted_direction, r.predicted_horizon, r.raw_confidence,
    r.calibrated_confidence, r.realized_direction, r.hit, r.return_pct,
    r.resolved_at,
  ].map(escape).join(",");
}

export async function fetchBacktestRows(opts: { days?: number } = {}): Promise<BacktestRow[]> {
  const days = opts.days ?? 60;
  const since = new Date(Date.now() - days * 24 * 60 * 60_000);
  return (await db.execute(sql`
    SELECT
      i.triggering_event_id AS event_id,
      i.id                  AS insight_id,
      i.symbol,
      e.category,
      i.asset_class,
      i.direction           AS predicted_direction,
      i.predicted_horizon,
      i.raw_confidence,
      i.calibrated_confidence,
      o.realized_direction,
      o.hit,
      o.return_pct,
      o.resolved_at
    FROM outcomes o
    JOIN insights i ON i.id = o.insight_id
    LEFT JOIN events e ON e.id = i.triggering_event_id
    WHERE o.resolved_at IS NOT NULL
      AND o.resolved_at >= ${since}
    ORDER BY o.resolved_at DESC;
  `)) as unknown as BacktestRow[];
}

async function main() {
  const args = process.argv.slice(2);
  const daysArg = args.find((a) => a.startsWith("--days="));
  const days = daysArg ? Number(daysArg.slice("--days=".length)) : 60;
  const tier1Only = args.includes("--tier1-only");

  const rows = await fetchBacktestRows({ days });

  process.stdout.write(csvHeader() + "\n");
  for (const r of rows) {
    if (tier1Only && !TIER1_CATEGORIES.has(r.category ?? "")) continue;
    process.stdout.write(csvRow(r) + "\n");
  }

  // Summary to stderr
  const stats = computeBucketStats(rows);
  const tier1 = tier1HitRate(stats);
  process.stderr.write(`\n=== Backtest summary (last ${days} days) ===\n`);
  process.stderr.write(`Resolved insights: ${rows.length}\n`);
  process.stderr.write(`Tier-1 hit rate: ${(tier1.hitRate * 100).toFixed(1)}% (${tier1.hits}/${tier1.n})\n`);
  if (tier1.hitRate < 0.6 && tier1.n >= 30) {
    process.stderr.write(`⚠ Launch gate NOT met (≥60% required on Tier-1 categories).\n`);
  } else if (tier1.hitRate >= 0.6) {
    process.stderr.write(`✓ Launch gate met.\n`);
  } else {
    process.stderr.write(`(sample too small to evaluate launch gate; need ≥30 resolved Tier-1 outcomes)\n`);
  }
  process.stderr.write(`\nPer-bucket breakdown:\n`);
  for (const s of stats.slice(0, 30)) {
    process.stderr.write(
      `  ${s.bucketKey.padEnd(40)} n=${String(s.n).padStart(4)} hit=${(s.hitRate * 100).toFixed(1).padStart(5)}% brier=${s.brier.toFixed(3)} avg_conf=${(s.avgConfidence * 100).toFixed(1)}%\n`,
    );
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  main().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
