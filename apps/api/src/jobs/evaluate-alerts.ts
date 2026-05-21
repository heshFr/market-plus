import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import { deliverNotification } from "@marketpulse/notifications";

interface NewInsight {
  insight_id: string;
  symbol: string;
  direction: string | null;
  calibrated_confidence: number | null;
  triggering_event_id: string | null;
  event_title: string | null;
  created_at: Date;
}

const STATE_KEY = "evaluate-alerts:last-run";

async function readLastRun(): Promise<Date> {
  const rows = (await db.execute(sql`
    SELECT created_at FROM audit_log
    WHERE action = ${STATE_KEY}
    ORDER BY created_at DESC LIMIT 1;
  `)) as unknown as Array<{ created_at: Date }>;
  if (rows[0]) return new Date(rows[0].created_at);
  // Default: 15 minutes ago for first run
  return new Date(Date.now() - 15 * 60_000);
}

async function writeLastRun(): Promise<void> {
  await db.execute(sql`
    INSERT INTO audit_log (actor, action, target_type, target_id, metadata)
    VALUES ('system', ${STATE_KEY}, 'job', NULL, '{}'::jsonb);
  `);
}

export async function evaluateAlerts(): Promise<{
  candidates: number;
  watchlistMatches: number;
  delivered: number;
  failed: number;
}> {
  const since = await readLastRun();
  const insights = (await db.execute(sql`
    SELECT i.id AS insight_id, i.symbol, i.direction, i.calibrated_confidence,
           i.triggering_event_id, i.created_at, e.title AS event_title
    FROM insights i
    LEFT JOIN events e ON e.id = i.triggering_event_id
    WHERE i.created_at > ${since}
    ORDER BY i.created_at ASC
    LIMIT 500;
  `)) as unknown as NewInsight[];

  let watchlistMatches = 0;
  let delivered = 0;
  let failed = 0;

  for (const ins of insights) {
    if (!ins.symbol || !ins.direction) continue;
    const watchers = (await db.execute(sql`
      SELECT DISTINCT w.user_id
      FROM watchlist_items wi
      JOIN watchlists w ON w.id = wi.watchlist_id
      WHERE wi.symbol = ${ins.symbol};
    `)) as unknown as Array<{ user_id: string }>;
    watchlistMatches += watchers.length;
    if (watchers.length === 0) continue;

    const conf = ins.calibrated_confidence ?? 0;
    const arrow = ins.direction === "up" ? "↑" : ins.direction === "down" ? "↓" : "•";
    const title = `${arrow} ${ins.symbol} • ${(conf * 100).toFixed(0)}%`;
    const body = ins.event_title ?? `New ${ins.direction} insight on ${ins.symbol}`;

    for (const w of watchers) {
      try {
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
        delivered++;
      } catch (err) {
        failed++;
        console.error("[evaluate-alerts] deliver failed:", err instanceof Error ? err.message : err);
      }
    }
  }

  await writeLastRun();
  return { candidates: insights.length, watchlistMatches, delivered, failed };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  evaluateAlerts().then((s) => {
    console.log("[evaluate-alerts]", s);
    process.exit(0);
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
