import { generateInsight } from "../insight.js";

const result = await generateInsight({
  eventId: "smoke-test-1",
  eventTitle: "China Blocks Meta $2 Billion Acquisition of AI Firm Manus",
  eventSummary: "Chinese regulators have reportedly blocked Meta's planned acquisition of AI firm Manus over national security concerns.",
  categories: ["tech", "regulatory", "geopolitical"],
  regions: ["cn", "us"],
  symbol: "META",
  assetName: "Meta Platforms Inc.",
  assetType: "stock",
  priceSnapshot: "META trading near 52-week highs",
  sentimentSnapshot: "Mixed; tech investors cautious on China exposure",
});

console.log(JSON.stringify(result, null, 2));
process.exit(0);
