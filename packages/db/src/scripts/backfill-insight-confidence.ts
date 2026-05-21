import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const result = await sql`
  UPDATE insights
  SET raw_confidence = confidence_score,
      calibrated_confidence = confidence_score
  WHERE confidence_score IS NOT NULL
    AND (raw_confidence IS NULL OR calibrated_confidence IS NULL);
`;

await sql.end();
console.log(`backfilled ${result.count} insights`);
