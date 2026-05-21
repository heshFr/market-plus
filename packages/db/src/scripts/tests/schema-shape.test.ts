import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

interface Col {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: string;
}

const required: Record<string, string[]> = {
  events: ["classified_at", "deep_analyzed_at", "ingestion_lag_ms", "is_scheduled", "parent_event_id"],
  insights: ["raw_confidence", "calibrated_confidence", "calibration_bucket_key", "asset_class"],
  users: ["preferred_broker"],
  watchlist_items: ["alert_threshold_pct"],
  event_classifications: ["id", "event_id", "is_market_moving", "urgency", "implied_assets", "classifier_model"],
  prediction_chains: ["id", "insight_id", "stages", "retrieved_precedents", "macro_snapshot"],
  outcomes: ["id", "insight_id", "symbol", "predicted_direction", "horizon_ends_at", "hit"],
  model_calibration: ["bucket_key", "n_resolved", "hit_rate", "confidence_correction"],
  push_subscriptions: ["user_id", "endpoint", "p256dh_key", "auth_key"],
  nse_trading_calendar: ["trading_date", "is_holiday", "session_open", "session_close"],
  audit_log: ["actor", "action", "target_type", "target_id"],
};

const cols = await sql<Col[]>`
  SELECT table_name, column_name, data_type, is_nullable
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = ANY(${Object.keys(required)});
`;

let failures = 0;
for (const [table, expectedCols] of Object.entries(required)) {
  const actualCols = new Set(cols.filter((c) => c.table_name === table).map((c) => c.column_name));
  for (const c of expectedCols) {
    try {
      assert.ok(actualCols.has(c), `expected column ${table}.${c} missing`);
    } catch (e) {
      console.error("FAIL:", (e as Error).message);
      failures++;
    }
  }
}

await sql.end();

if (failures > 0) {
  console.error(`\n${failures} schema-shape assertion(s) failed.`);
  process.exit(1);
}
console.log("schema-shape.test.ts: OK");
