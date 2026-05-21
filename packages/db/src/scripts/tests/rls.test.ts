import postgres from "postgres";
import assert from "node:assert/strict";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const userScoped = ["push_subscriptions"];
const systemOwned = [
  "event_classifications",
  "prediction_chains",
  "outcomes",
  "model_calibration",
  "nse_trading_calendar",
  "audit_log",
];
const allNew = [...userScoped, ...systemOwned];

const tableStatus = await sql<{ tablename: string; rowsecurity: boolean }[]>`
  SELECT tablename, rowsecurity FROM pg_tables
  WHERE schemaname='public' AND tablename = ANY(${allNew});
`;

const policies = await sql<{ tablename: string; policyname: string }[]>`
  SELECT tablename, policyname FROM pg_policies
  WHERE schemaname='public' AND tablename = ANY(${allNew});
`;

let failures = 0;

// All new tables: RLS must be ON
for (const t of allNew) {
  const row = tableStatus.find((r) => r.tablename === t);
  try {
    assert.ok(row, `table ${t} missing from pg_tables`);
    assert.equal(row!.rowsecurity, true, `RLS off on ${t}`);
  } catch (e) {
    console.error("FAIL:", (e as Error).message);
    failures++;
  }
}

// User-scoped: must have at least one policy
for (const t of userScoped) {
  const has = policies.some((p) => p.tablename === t);
  try {
    assert.ok(has, `no RLS policy on user-scoped table ${t}`);
  } catch (e) {
    console.error("FAIL:", (e as Error).message);
    failures++;
  }
}

// System-owned: must have ZERO policies for `authenticated` role
// (service role bypasses RLS, so absence of authenticated policies is the lock)
for (const t of systemOwned) {
  const policiesForT = policies.filter((p) => p.tablename === t);
  // We allow no policies at all (default deny) OR explicit deny policies.
  try {
    assert.ok(policiesForT.length === 0,
      `system-owned table ${t} has policies; expected none (default deny). Found: ${policiesForT.map(p=>p.policyname).join(",")}`);
  } catch (e) {
    console.error("FAIL:", (e as Error).message);
    failures++;
  }
}

await sql.end();

if (failures > 0) {
  console.error(`\n${failures} RLS assertion(s) failed.`);
  process.exit(1);
}
console.log("rls.test.ts: OK");
