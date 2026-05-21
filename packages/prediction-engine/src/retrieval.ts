import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";
import type { PrecedentMatch, Direction, EventCategory, AssetClass, Horizon } from "./types";

export interface RetrievalQuery {
  category: EventCategory;
  assetClass: AssetClass;
  horizon: Horizon;
  excludeEventId: string;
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
