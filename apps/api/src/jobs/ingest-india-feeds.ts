import { fetchNseCorp } from "./sources/nse-corp.js";
import { fetchBseCorp } from "./sources/bse-corp.js";
import { fetchSebi } from "./sources/sebi.js";
import { fetchRbi } from "./sources/rbi.js";
import { insertAndTrigger, type IngestSummary } from "./sources/_shared.js";

export async function ingestIndiaFeedsEvents(): Promise<IngestSummary> {
  const [a, b, c, d] = await Promise.all([fetchNseCorp(), fetchBseCorp(), fetchSebi(), fetchRbi()]);
  const all = [...a, ...b, ...c, ...d];
  console.log(`[ingest-india] nse=${a.length}, bse=${b.length}, sebi=${c.length}, rbi=${d.length}`);
  const summary = await insertAndTrigger(all);
  console.log(`[ingest-india] ${JSON.stringify(summary)}`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  ingestIndiaFeedsEvents().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
