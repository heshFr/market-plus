import { db, schema } from "@marketpulse/db";
import { generateInsight } from "@marketpulse/ai";
import { and, eq, gte, isNull, or, sql } from "drizzle-orm";

// Map event categories to candidate symbols. Keep this small and curated for v1
// — Phase B's job is to seed the dashboard, not be exhaustive. Phase C will add
// proper LLM-driven event-to-asset linking.
const CATEGORY_TO_SYMBOLS: Record<string, string[]> = {
  macro: ["SPX", "NDX", "GOLD", "DXY", "US10Y"],
  monetary: ["SPX", "NDX", "GOLD", "US10Y", "DXY"],
  earnings: ["SPX", "NDX"],
  regulatory: ["META", "GOOGL", "AAPL", "AMZN"],
  india: ["NIFTY", "SENSEX"],
  energy: ["WTI", "XOM", "CVX"],
  crypto: ["BTC", "ETH", "SOL"],
  geopolitical: ["GOLD", "WTI", "DXY", "SPX"],
  tech: ["NVDA", "MSFT", "AAPL", "GOOGL", "AMZN", "META"],
};

function symbolsForCategories(categories: string[]): string[] {
  const set = new Set<string>();
  for (const c of categories) {
    const list = CATEGORY_TO_SYMBOLS[c] ?? [];
    for (const s of list) set.add(s);
  }
  // Cap at 3 symbols per event to control cost while still seeding coverage
  return Array.from(set).slice(0, 3);
}

export type BackfillSummary = {
  eventsConsidered: number;
  eventsProcessed: number;
  insightsCreated: number;
  insightsSkippedExisting: number;
  errors: number;
};

export async function backfillInsights(opts?: { hours?: number; limit?: number }): Promise<BackfillSummary> {
  const hours = opts?.hours ?? 24;
  const limit = opts?.limit ?? 30;
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

  const recent = await db
    .select()
    .from(schema.events)
    .where(
      and(
        gte(schema.events.detectedAt, cutoff),
        or(isNull(schema.events.processedAt), eq(schema.events.processedAt, schema.events.processedAt)), // include all
      ),
    )
    .orderBy(sql`${schema.events.severity} DESC, ${schema.events.detectedAt} DESC`)
    .limit(limit);

  let processed = 0;
  let created = 0;
  let skipped = 0;
  let errors = 0;

  for (const event of recent) {
    const symbols = symbolsForCategories(event.categories);
    if (symbols.length === 0) continue;
    processed++;

    for (const symbol of symbols) {
      // Skip if we already have an insight for this (event, symbol) pair
      const existing = await db
        .select({ id: schema.insights.id })
        .from(schema.insights)
        .where(
          and(eq(schema.insights.symbol, symbol), eq(schema.insights.triggeringEventId, event.id)),
        )
        .limit(1);
      if (existing.length > 0) {
        skipped++;
        continue;
      }

      const asset = await db
        .select({ name: schema.assets.name, type: schema.assets.type })
        .from(schema.assets)
        .where(eq(schema.assets.symbol, symbol))
        .limit(1);
      const assetRow = asset[0];
      if (!assetRow) continue;

      try {
        const result = await generateInsight({
          eventId: event.id,
          eventTitle: event.title,
          eventSummary: event.summary,
          categories: event.categories,
          regions: event.regions,
          symbol,
          assetName: assetRow.name,
          assetType: assetRow.type,
        });

        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await db.insert(schema.insights).values({
          symbol,
          triggeringEventId: event.id,
          direction: result.direction,
          timeHorizon: result.time_horizon,
          confidenceLevel: result.confidence_level,
          confidenceScore: result.confidence_score,
          explanationBeginner: result.explanation_beginner,
          explanationExpert: result.explanation_expert,
          invalidationConditions: result.invalidation_conditions,
          historicalPrecedent: result.historical_precedent,
          modelUsed: result.modelUsed,
          rawResponse: result as unknown as Record<string, unknown>,
          expiresAt,
        });

        // Link event to asset
        await db
          .insert(schema.eventAssets)
          .values({ eventId: event.id, symbol })
          .onConflictDoNothing();

        created++;
      } catch (err) {
        errors++;
        console.warn(`  ! ${symbol} <- ${event.title.slice(0, 60)}: ${err instanceof Error ? err.message : err}`);
      }
    }

    // Mark event as processed
    await db
      .update(schema.events)
      .set({ processedAt: new Date() })
      .where(eq(schema.events.id, event.id));
  }

  return {
    eventsConsidered: recent.length,
    eventsProcessed: processed,
    insightsCreated: created,
    insightsSkippedExisting: skipped,
    errors,
  };
}
