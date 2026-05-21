import { db } from "@marketpulse/db";
import { getFlag } from "@marketpulse/db/queries/feature-flags";
import { sql } from "drizzle-orm";
import type { ProcessResult, AssetClass, Horizon } from "./types";
import { preFilter } from "./pre-filter";
import { classifyEvent } from "./classifier";
import { retrievePrecedents } from "./retrieval";
import { macroSnapshot } from "./macro";
import { reason } from "./reasoner";
import { calibrate } from "./calibrator";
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
  return "equity";
}

export async function process(eventId: string): Promise<ProcessResult> {
  const start = Date.now();
  const event = await loadEvent(eventId);
  if (!event) throw new Error(`process: event ${eventId} not found`);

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

  // Spec §9C kill switch — deep_reasoner_enabled. When off, we ship the fast
  // classification but skip the Anthropic-backed deep path entirely.
  const deepEnabled = await getFlag("deep_reasoner_enabled", true);
  if (!deepEnabled) {
    return {
      eventId,
      classified: true,
      classification: cls.output,
      insights: [],
      totalLatencyMs: Date.now() - start,
    };
  }

  const macro = await macroSnapshot();

  const insights: ProcessResult["insights"] = [];
  for (const symbol of cls.output.implied_assets) {
    const asset = await loadAsset(symbol);
    if (!asset) continue;
    const ac = dbTypeToAssetClass(asset.type);
    const horizon: Horizon = cls.output.urgency === "breaking" ? "intraday" : "short";

    const precedents = await retrievePrecedents({
      category: cls.output.category,
      assetClass: ac,
      horizon,
      excludeEventId: event.id,
      limit: 5,
    });

    const r = await reason({
      eventTitle: event.title,
      eventSummary: event.summary,
      category: cls.output.category,
      symbol, assetName: asset.name, assetClass: ac,
      precedents, macro,
    });

    const cleanModel = r.modelUsed.split(" ")[0]!;
    const cal = await calibrate({
      category: cls.output.category, assetClass: ac, horizon,
      model: cleanModel, rawConfidence: r.output.raw_confidence,
    });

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
      priceAtPrediction: null,
    });
    insights.push(persisted);
  }

  await markEventDeepAnalyzed(event.id);
  return { eventId, classified: true, classification: cls.output, insights, totalLatencyMs: Date.now() - start };
}
