import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import { deliverNotification } from "@marketpulse/notifications";

interface EodRow {
  outcome_id: string;
  symbol: string;
  predicted_direction: string;
  realized_direction: string | null;
  hit: boolean | null;
  return_pct: number | null;
}

/**
 * End-of-day recap job — runs at 15:35 IST after NSE close.
 * Sends per-user digest of outcomes resolved today.
 */
export async function runEodBriefing(opts: { now?: Date } = {}): Promise<{
  resolvedToday: number;
  users: number;
  delivered: number;
}> {
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - 12 * 60 * 60_000);

  const rows = (await db.execute(sql`
    SELECT id AS outcome_id, symbol, predicted_direction, realized_direction,
           hit, return_pct
    FROM outcomes
    WHERE resolved_at IS NOT NULL
      AND resolved_at > ${since}
    ORDER BY resolved_at DESC
    LIMIT 20;
  `)) as unknown as EodRow[];

  if (rows.length === 0) {
    return { resolvedToday: 0, users: 0, delivered: 0 };
  }

  const hits = rows.filter((r) => r.hit === true).length;
  const misses = rows.filter((r) => r.hit === false).length;
  const hitRate = hits + misses > 0 ? hits / (hits + misses) : 0;

  const userRows = (await db.execute(sql`
    SELECT DISTINCT u.id
    FROM users u
    LEFT JOIN user_preferences up ON up.user_id = u.id
    WHERE u.onboarding_completed_at IS NOT NULL
      AND (up.notification_preferences -> 'channels' ->> 'email')::boolean IS NOT FALSE;
  `)) as unknown as Array<{ id: string }>;

  const title = `EOD recap • ${hits}/${hits + misses} hits (${(hitRate * 100).toFixed(0)}%)`;
  const top = rows
    .slice(0, 5)
    .map((r) => {
      const dot = r.hit === true ? "●" : r.hit === false ? "○" : "·";
      const ret = r.return_pct != null ? `${Number(r.return_pct) > 0 ? "+" : ""}${Number(r.return_pct).toFixed(2)}%` : "—";
      return `${dot} ${r.symbol} ${r.predicted_direction} → ${r.realized_direction ?? "halted"} (${ret})`;
    })
    .join("\n");

  let delivered = 0;
  for (const u of userRows) {
    try {
      await deliverNotification({
        userId: u.id,
        type: "eod",
        severity: "low",
        title,
        body: top,
        channels: ["email", "in_app"],
        url: "/track-record",
        data: { resolvedCount: rows.length, hits, misses },
      });
      delivered++;
    } catch (err) {
      console.error("[briefing-eod]", err instanceof Error ? err.message : err);
    }
  }
  return { resolvedToday: rows.length, users: userRows.length, delivered };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  runEodBriefing().then((s) => {
    console.log("[briefing-eod]", s);
    process.exit(0);
  }).catch((e) => { console.error(e); process.exit(1); });
}
