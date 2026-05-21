import postgres from "postgres";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Two distinct users — IDs are synthetic; we use SET LOCAL to impersonate auth.uid()
const userA = randomUUID();
const userB = randomUUID();

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

let failures = 0;

try {
  // Insert a push_subscription owned by userA, bypassing RLS via direct insert as superuser.
  // (DATABASE_URL on local dev typically connects as the schema owner = bypasses RLS.)
  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
    VALUES (${userA}, ${"https://test.example/" + userA}, 'k1', 'k2')
    ON CONFLICT DO NOTHING;
  `;

  // Now impersonate userB inside a transaction by setting role + auth.uid().
  await sql.begin(async (tx) => {
    await tx`SET LOCAL ROLE authenticated;`;
    await tx`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: userB, role: "authenticated" })}, true);`;

    const visible = await tx<{ count: number }[]>`
      SELECT COUNT(*)::int AS count FROM push_subscriptions WHERE user_id = ${userA};
    `;

    try {
      assert.ok(visible[0], "COUNT(*) returned no row");
      assert.equal(visible[0].count, 0, "user B was able to read user A's push_subscription via RLS bypass");
    } catch (e) {
      console.error("FAIL:", (e as Error).message);
      failures++;
    }
  });

  // Cleanup
  await sql`DELETE FROM push_subscriptions WHERE user_id IN (${userA}, ${userB});`;
} catch (err) {
  console.error("test setup error:", err);
  failures++;
}

await sql.end();

if (failures > 0) {
  console.error(`\n${failures} isolation assertion(s) failed.`);
  process.exit(1);
}
console.log("cross-user-isolation.test.ts: OK");
