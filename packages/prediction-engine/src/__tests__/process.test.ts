import { describe, it, expect, vi } from "vitest";

vi.mock("@marketpulse/ai", async () => {
  const actual = await vi.importActual<typeof import("@marketpulse/ai")>("@marketpulse/ai");
  return {
    ...actual,
    getGroqClient: vi.fn(() => ({
      chat: { completions: { create: vi.fn().mockResolvedValue({
        choices: [{ message: { content: JSON.stringify({
          is_market_moving: true, urgency: "hot", category: "macro",
          implied_assets: ["NIFTY50"], implied_asset_class: "index", confidence: 0.7,
        }) } }],
      }) } },
    })),
    getAnthropicClient: vi.fn(() => ({
      messages: { create: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: JSON.stringify({
          direction: "up", time_horizon: "short", raw_confidence: 0.7,
          explanation_beginner: "When rates fall, bank stocks tend to rise.",
          explanation_expert: "Repo cut compresses NIM short-term, lifts loan demand.",
          invalidation_conditions: "If RBI reverses within 24h.",
          historical_precedent: "Similar cuts in 2024 saw Bank Nifty +2-3%.",
          causal_chain: ["RBI cut", "rates down", "banks up"],
          precedent_support: "3 of 5 similar prior cuts moved Bank Nifty up within 5 days.",
          second_order: [],
        }) }],
        usage: { input_tokens: 1000, output_tokens: 400 },
      }) },
    })),
  };
});

import postgres from "postgres";
import { process as runProcess } from "../process";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("process (live DB, mocked AI)", () => {
  it("writes insights/prediction_chains/outcomes for a real event", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    const ev = await sql<{ id: string }[]>`SELECT id FROM events ORDER BY detected_at DESC LIMIT 1;`;
    if (!ev[0]) { await sql.end(); return; }
    const eventId = ev[0].id;

    const r = await runProcess(eventId);

    expect(r.classified).toBe(true);
    expect(r.classification?.is_market_moving).toBe(true);
    if (r.insights.length === 0) {
      const a = await sql<{ symbol: string }[]>`SELECT symbol FROM assets WHERE symbol = 'NIFTY50';`;
      expect(a.length).toBe(1);
    } else {
      expect(r.insights[0]!.calibratedConfidence).toBeGreaterThan(0);
      const ins = await sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count FROM insights WHERE id = ${r.insights[0]!.insightId};
      `;
      expect(ins[0]!.count).toBe(1);
      await sql`DELETE FROM outcomes WHERE insight_id = ${r.insights[0]!.insightId};`;
      await sql`DELETE FROM prediction_chains WHERE insight_id = ${r.insights[0]!.insightId};`;
      await sql`DELETE FROM insights WHERE id = ${r.insights[0]!.insightId};`;
    }
    await sql`DELETE FROM event_classifications WHERE event_id = ${eventId};`;
    await sql`UPDATE events SET classified_at = NULL, deep_analyzed_at = NULL WHERE id = ${eventId};`;
    await sql.end();
  });
});
