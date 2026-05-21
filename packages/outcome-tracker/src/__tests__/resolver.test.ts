import { describe, it, expect, vi } from "vitest";
import postgres from "postgres";

vi.mock("../price-fetch", () => ({
  fetchPriceAt: vi.fn(async (symbol: string, asOf: Date) => ({
    symbol, ts: asOf, price: 105, source: "cached" as const,
  })),
}));

import { resolveDue } from "../resolver";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("resolveDue (live DB, mocked price)", () => {
  it("resolves a synthetic outcome end-to-end", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

    const insight = await sql<{ id: string; symbol: string }[]>`
      SELECT id, symbol FROM insights ORDER BY created_at DESC LIMIT 1;
    `;
    if (!insight[0]) { await sql.end(); return; }

    const inserted = await sql<{ id: string }[]>`
      INSERT INTO outcomes (insight_id, symbol, predicted_direction, predicted_horizon, horizon_ends_at, price_at_prediction)
      VALUES (${insight[0].id}, ${insight[0].symbol}, 'up', 'intraday', NOW() - interval '1 hour', 100)
      ON CONFLICT (insight_id) DO UPDATE SET
        predicted_direction = 'up',
        horizon_ends_at = NOW() - interval '1 hour',
        resolved_at = NULL,
        price_at_horizon = NULL,
        realized_direction = NULL,
        hit = NULL,
        return_pct = NULL,
        resolution_source = NULL,
        price_at_prediction = 100
      RETURNING id;
    `;
    const outcomeId = inserted[0]!.id;

    const summary = await resolveDue({ batchSize: 50 });
    expect(summary.attempted).toBeGreaterThan(0);

    const final = await sql<{ resolved_at: Date | null; hit: boolean | null; realized_direction: string | null; return_pct: string | null }[]>`
      SELECT resolved_at, hit, realized_direction, return_pct FROM outcomes WHERE id = ${outcomeId};
    `;
    expect(final[0]!.resolved_at).not.toBeNull();
    expect(final[0]!.hit).toBe(true);
    expect(final[0]!.realized_direction).toBe("up");
    expect(Number(final[0]!.return_pct)).toBeCloseTo(5, 4);

    await sql`DELETE FROM outcomes WHERE id = ${outcomeId};`;
    await sql.end();
  }, 30_000);
});
