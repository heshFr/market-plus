import { fetchNewsApi } from "./sources/newsapi.js";
import { fetchGNews } from "./sources/gnews.js";
import { fetchMarketaux } from "./sources/marketaux.js";
import { insertAndTrigger, type IngestSummary } from "./sources/_shared.js";

export async function ingestNewsEvents(): Promise<IngestSummary> {
  const [a, b, c] = await Promise.all([fetchNewsApi(), fetchGNews(), fetchMarketaux()]);
  const all = [...a, ...b, ...c];
  console.log(`[ingest-news] sources: newsapi=${a.length}, gnews=${b.length}, marketaux=${c.length}`);
  const summary = await insertAndTrigger(all);
  console.log(`[ingest-news] ${JSON.stringify(summary)}`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  ingestNewsEvents().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
