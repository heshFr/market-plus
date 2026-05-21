import { Hono } from "hono";
import { Receiver } from "@upstash/qstash";
import { ingestGdeltEvents } from "./ingest-gdelt.js";
import { ingestNewsEvents } from "./ingest-news.js";
import { ingestIndiaFeedsEvents } from "./ingest-india-feeds.js";
import { ingestTier3Events } from "./ingest-tier3.js";
import { syncAllHoldings } from "./sync-holdings.js";
import { backfillInsights } from "./backfill-insights.js";
import { runResolveOutcomes } from "./resolve-outcomes.js";
import { evaluateAlerts } from "./evaluate-alerts.js";
import { runPreMarketBriefing } from "./briefing-premarket.js";
import { runEodBriefing } from "./briefing-eod.js";

const jobs = new Hono();

const receiver = process.env.QSTASH_CURRENT_SIGNING_KEY
  ? new Receiver({
      currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY!,
      nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY!,
    })
  : null;

async function verifyQstash(req: Request, body: string): Promise<boolean> {
  if (!receiver) return process.env.NODE_ENV !== "production";
  const signature = req.headers.get("upstash-signature");
  if (!signature) return false;
  try {
    return await receiver.verify({ signature, body, url: req.url });
  } catch {
    return false;
  }
}

function isInternalKey(req: Request): boolean {
  const key = req.headers.get("x-internal-key");
  return !!process.env.INTERNAL_JOB_KEY && key === process.env.INTERNAL_JOB_KEY;
}

jobs.post("/ingest-gdelt", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await ingestGdeltEvents();
  return c.json({ ok: true, ...summary });
});

jobs.post("/ingest-gdelt/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await ingestGdeltEvents();
  return c.json({ ok: true, ...summary });
});

jobs.post("/backfill-insights", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await backfillInsights({ hours: 24, limit: 25 });
  return c.json({ ok: true, ...summary });
});

jobs.post("/backfill-insights/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await backfillInsights({ hours: 24, limit: 25 });
  return c.json({ ok: true, ...summary });
});

jobs.post("/sync-holdings", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await syncAllHoldings();
  return c.json({ ok: true, ...summary });
});

jobs.post("/sync-holdings/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await syncAllHoldings();
  return c.json({ ok: true, ...summary });
});

jobs.post("/resolve-outcomes", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const result = await runResolveOutcomes();
  return c.json(result);
});

jobs.post("/resolve-outcomes/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const result = await runResolveOutcomes();
  return c.json(result);
});

jobs.post("/ingest-news", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await ingestNewsEvents();
  return c.json({ ok: true, ...summary });
});

jobs.post("/ingest-news/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await ingestNewsEvents();
  return c.json({ ok: true, ...summary });
});

jobs.post("/ingest-india-feeds", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await ingestIndiaFeedsEvents();
  return c.json({ ok: true, ...summary });
});

jobs.post("/ingest-india-feeds/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await ingestIndiaFeedsEvents();
  return c.json({ ok: true, ...summary });
});

jobs.post("/evaluate-alerts", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await evaluateAlerts();
  return c.json({ ok: true, ...summary });
});

jobs.post("/evaluate-alerts/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await evaluateAlerts();
  return c.json({ ok: true, ...summary });
});

jobs.post("/ingest-tier3", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await ingestTier3Events();
  return c.json({ ok: true, ...summary });
});

jobs.post("/ingest-tier3/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await ingestTier3Events();
  return c.json({ ok: true, ...summary });
});

jobs.post("/briefing-premarket", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await runPreMarketBriefing();
  return c.json({ ok: true, ...summary });
});

jobs.post("/briefing-premarket/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await runPreMarketBriefing();
  return c.json({ ok: true, ...summary });
});

jobs.post("/briefing-eod", async (c) => {
  const body = await c.req.text();
  const ok = await verifyQstash(c.req.raw, body);
  if (!ok) return c.json({ error: "invalid signature" }, 401);
  const summary = await runEodBriefing();
  return c.json({ ok: true, ...summary });
});

jobs.post("/briefing-eod/manual", async (c) => {
  if (!isInternalKey(c.req.raw)) return c.json({ error: "unauthorized" }, 401);
  const summary = await runEodBriefing();
  return c.json({ ok: true, ...summary });
});

export { jobs };
