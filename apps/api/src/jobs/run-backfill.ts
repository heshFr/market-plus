import { backfillInsights } from "./backfill-insights.js";

console.log("Starting insight backfill...");
const summary = await backfillInsights({ hours: 24, limit: 25 });
console.log("Backfill summary:", summary);
process.exit(0);
