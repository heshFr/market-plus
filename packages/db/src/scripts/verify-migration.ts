import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

// Every user-scoped table must have RLS ON. Add to this list when creating new user-scoped tables.
const userScopedTables = [
  "user_preferences",
  "alert_rules",
  "alert_history",
  "notifications",
  "broker_connections",
  "broker_holdings_cache",
  "watchlists",
  "watchlist_items",
  "push_subscriptions",
  "portfolios",
  "portfolio_holdings",
  "dashboard_layouts",
];

// System-owned tables (RLS ON, FORCE, mutations via service-role only).
// After migrations 0003/0004 apply, feature_flags + events/insights/assets are included.
const systemOwnedTables = [
  "event_classifications",
  "prediction_chains",
  "outcomes",
  "model_calibration",
  "nse_trading_calendar",
  "audit_log",
  "feature_flags",
  "events",
  "insights",
  "assets",
];

const tables = await sql<{ tablename: string; rowsecurity: boolean }[]>`
  SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
`;
const policies = await sql<{ tablename: string; policyname: string }[]>`
  SELECT tablename, policyname FROM pg_policies WHERE schemaname='public' ORDER BY tablename;
`;

console.log("\nPublic tables + RLS status:");
for (const t of tables) console.log(`  [${t.rowsecurity ? "RLS ON " : "rls off"}] ${t.tablename}`);

console.log(`\nPolicies (${policies.length}):`);
for (const p of policies) console.log(`  ${p.tablename} -> ${p.policyname}`);

let failures = 0;

for (const t of [...userScopedTables, ...systemOwnedTables]) {
  const row = tables.find((r) => r.tablename === t);
  if (!row) {
    console.error(`MISSING: table ${t} not in public schema`);
    failures++;
    continue;
  }
  if (!row.rowsecurity) {
    console.error(`RLS-OFF: ${t} has RLS disabled`);
    failures++;
  }
}

for (const t of userScopedTables) {
  const has = policies.some((p) => p.tablename === t);
  if (!has) {
    console.error(`NO-POLICY: user-scoped table ${t} has no RLS policy`);
    failures++;
  }
}

await sql.end();
if (failures > 0) {
  console.error(`\n${failures} verify-migration assertion(s) failed.`);
  process.exit(1);
}
console.log("\nverify-migration.ts: OK");
