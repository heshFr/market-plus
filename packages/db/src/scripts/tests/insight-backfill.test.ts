import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const result = await sql<{ count: number }[]>`
  SELECT COUNT(*)::int AS count
  FROM insights
  WHERE confidence_score IS NOT NULL
    AND (raw_confidence IS NULL OR calibrated_confidence IS NULL);
`;

await sql.end();

const count = result[0]?.count ?? 0;
if (count > 0) {
  console.error(`FAIL: ${count} insight rows have confidence_score but missing raw/calibrated copy`);
  process.exit(1);
}
console.log("insight-backfill.test.ts: OK");
