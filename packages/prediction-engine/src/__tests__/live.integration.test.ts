import { describe, it, expect } from "vitest";
import postgres from "postgres";
import { process as runPredictionEngine } from "../process";

const live = process.env.RUN_LIVE_AI === "1" && !!process.env.DATABASE_URL && !!process.env.GROQ_API_KEY && !!process.env.ANTHROPIC_API_KEY;
const d = live ? describe : describe.skip;

d("live AI integration (RUN_LIVE_AI=1)", () => {
  it("classifies + reasons on a real event end-to-end", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    const ev = await sql<{ id: string }[]>`
      SELECT id FROM events
      WHERE classified_at IS NULL
      ORDER BY detected_at DESC LIMIT 1;
    `;
    if (!ev[0]) { await sql.end(); return; }
    const eventId = ev[0].id;

    const r = await runPredictionEngine(eventId);
    expect(r.classified).toBe(true);
    if (r.classification?.is_market_moving) {
      expect(r.insights.length).toBeGreaterThan(0);
      for (const ins of r.insights) {
        expect(ins.calibratedConfidence).toBeGreaterThan(0);
        expect(ins.totalCostUsd).toBeGreaterThan(0);
      }
    }
    await sql.end();
  }, 90_000);
});
