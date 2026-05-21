import { describe, it, expect } from "vitest";
import postgres from "postgres";
import { persistClassification, markEventClassified } from "../persist";

const d = process.env.DATABASE_URL ? describe : describe.skip;

d("persist (live DB)", () => {
  it("upserts an event_classification row", async () => {
    const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    const ev = await sql<{ id: string }[]>`SELECT id FROM events ORDER BY detected_at DESC LIMIT 1;`;
    if (ev.length === 0) {
      await sql.end();
      return;
    }
    const eventId = ev[0]!.id;

    await persistClassification({
      eventId,
      classification: {
        is_market_moving: true, urgency: "hot", category: "macro",
        implied_assets: ["RELIANCE", "TCS"], implied_asset_class: "equity", confidence: 0.8,
      },
      classifierModel: "test-model",
      latencyMs: 1500,
    });
    await markEventClassified(eventId);

    const r = await sql<{ urgency: string; implied_assets: string[] }[]>`
      SELECT urgency, implied_assets FROM event_classifications WHERE event_id = ${eventId};
    `;
    expect(r[0]?.urgency).toBe("hot");
    expect(r[0]?.implied_assets).toContain("RELIANCE");

    await sql`DELETE FROM event_classifications WHERE event_id = ${eventId};`;
    await sql`UPDATE events SET classified_at = NULL WHERE id = ${eventId};`;
    await sql.end();
  });
});
