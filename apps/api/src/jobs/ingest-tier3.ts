import { fetchReddit } from "./sources/reddit.js";
import { fetchForexFactory } from "./sources/forex-factory.js";
import { insertAndTrigger, type IngestSummary } from "./sources/_shared.js";

export async function ingestTier3Events(): Promise<IngestSummary> {
  const [a, b] = await Promise.all([fetchReddit(), fetchForexFactory()]);
  const all = [...a, ...b];
  console.log(`[ingest-tier3] reddit=${a.length}, forexfactory=${b.length}`);
  const summary = await insertAndTrigger(all);
  console.log(`[ingest-tier3] ${JSON.stringify(summary)}`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  ingestTier3Events().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
