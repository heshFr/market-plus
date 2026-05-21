import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const rows = await sql`
  SELECT id, source, title, categories, severity, occurred_at
  FROM events
  ORDER BY detected_at DESC
  LIMIT 5
`;
console.log(`Sample of ${rows.length} most-recent events:`);
for (const r of rows) {
  console.log(`  [${r.severity}] ${r.title?.slice(0, 80)} (${r.categories?.join(",")})`);
}

const counts = await sql<{ source: string; n: string }[]>`
  SELECT source, COUNT(*)::text AS n FROM events GROUP BY source
`;
console.log("\nCounts by source:");
for (const c of counts) console.log(`  ${c.source}: ${c.n}`);

await sql.end();
