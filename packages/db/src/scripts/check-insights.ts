import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const counts = await sql<{ direction: string; n: string }[]>`
  SELECT direction, COUNT(*)::text AS n FROM insights GROUP BY direction
`;
console.log("Insights by direction:");
for (const c of counts) console.log(`  ${c.direction}: ${c.n}`);

const sample = await sql`
  SELECT i.symbol, i.direction, i.confidence_level, i.confidence_score, i.model_used,
         LEFT(i.explanation_beginner, 100) AS beginner_preview,
         e.title AS event_title
  FROM insights i
  JOIN events e ON e.id = i.triggering_event_id
  ORDER BY i.confidence_score DESC NULLS LAST
  LIMIT 5
`;
console.log("\nTop 5 by confidence:");
for (const r of sample) {
  console.log(`  ${r.symbol} ${r.direction.toUpperCase()} (${r.confidence_level} ${r.confidence_score}) [${r.model_used}]`);
  console.log(`    Event: ${r.event_title?.slice(0, 80)}`);
  console.log(`    Beginner: ${r.beginner_preview}...`);
}

const totals = await sql<{ events: string; insights: string; event_assets: string }[]>`
  SELECT
    (SELECT COUNT(*) FROM events)::text AS events,
    (SELECT COUNT(*) FROM insights)::text AS insights,
    (SELECT COUNT(*) FROM event_assets)::text AS event_assets
`;
console.log("\nTotals:", totals[0]);

await sql.end();
