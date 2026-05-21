import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import { deliverNotification } from "@marketpulse/notifications";

interface PreMarketRow {
  insight_id: string;
  symbol: string;
  direction: string | null;
  calibrated_confidence: number | null;
  event_title: string | null;
  horizon: string | null;
}

/**
 * Pre-market briefing job — runs daily at 07:00 IST via QStash cron.
 * Pulls the highest-confidence overnight insights and dispatches one digest
 * notification per user (in_app + email + push per their prefs).
 */
export async function runPreMarketBriefing(opts: { now?: Date } = {}): Promise<{
  candidates: number;
  users: number;
  delivered: number;
}> {
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - 16 * 60 * 60_000); // 16h lookback

  // Top-conviction overnight insights (cap at 5)
  const rows = (await db.execute(sql`
    SELECT
      i.id          AS insight_id,
      i.symbol      AS symbol,
      i.direction   AS direction,
      i.calibrated_confidence AS calibrated_confidence,
      i.predicted_horizon     AS horizon,
      e.title       AS event_title
    FROM insights i
    LEFT JOIN events e ON e.id = i.triggering_event_id
    WHERE i.created_at > ${since}
      AND i.direction IN ('up', 'down')
      AND i.calibrated_confidence IS NOT NULL
    ORDER BY i.calibrated_confidence DESC NULLS LAST, i.created_at DESC
    LIMIT 5;
  `)) as unknown as PreMarketRow[];

  if (rows.length === 0) {
    return { candidates: 0, users: 0, delivered: 0 };
  }

  const userRows = (await db.execute(sql`
    SELECT DISTINCT u.id
    FROM users u
    LEFT JOIN user_preferences up ON up.user_id = u.id
    WHERE u.onboarding_completed_at IS NOT NULL
      AND (up.notification_preferences -> 'channels' ->> 'email')::boolean IS NOT FALSE;
  `)) as unknown as Array<{ id: string }>;

  const title = `Pre-market briefing • ${rows.length} ${rows.length === 1 ? "call" : "calls"}`;
  const body = rows
    .map((r) => {
      const arrow = r.direction === "up" ? "↑" : "↓";
      const conf = r.calibrated_confidence != null ? ` ${(Number(r.calibrated_confidence) * 100).toFixed(0)}%` : "";
      const sub = r.event_title ?? "(no headline)";
      return `${arrow} ${r.symbol}${conf} — ${sub.slice(0, 80)}`;
    })
    .join("\n");

  let delivered = 0;
  for (const u of userRows) {
    try {
      await deliverNotification({
        userId: u.id,
        type: "premarket",
        severity: "medium",
        title,
        body,
        channels: ["push", "email", "in_app"],
        url: "/dashboard",
        data: { insightIds: rows.map((r) => r.insight_id) },
      });
      delivered++;
    } catch (err) {
      console.error("[briefing-premarket]", err instanceof Error ? err.message : err);
    }
  }
  return { candidates: rows.length, users: userRows.length, delivered };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  runPreMarketBriefing().then((s) => {
    console.log("[briefing-premarket]", s);
    process.exit(0);
  }).catch((e) => { console.error(e); process.exit(1); });
}
