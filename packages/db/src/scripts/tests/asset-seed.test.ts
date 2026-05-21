import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

const expectedSamples = [
  "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",   // Nifty 50
  "ZEEL", "INDHOTEL", "DMART", "BANKBARODA",             // Nifty Next 50
  "FEDERALBNK", "RBLBANK",                               // Bank Nifty
  "NIFTY50", "BANKNIFTY", "NIFTYIT",                     // indices
  "INRUSD",                                              // FX
  "BRENT", "WTI", "XAU",                                 // commodities
];

const removed = ["AAPL", "GOOGL", "TSLA", "BTC-USD", "ETH-USD"];

const present = await sql<{ symbol: string }[]>`
  SELECT symbol FROM assets WHERE symbol = ANY(${expectedSamples});
`;
const absent = await sql<{ symbol: string }[]>`
  SELECT symbol FROM assets WHERE symbol = ANY(${removed});
`;

let failures = 0;

for (const s of expectedSamples) {
  if (!present.find((p) => p.symbol === s)) {
    console.error(`FAIL: missing expected India asset ${s}`);
    failures++;
  }
}
if (absent.length > 0) {
  console.error(`FAIL: old US/crypto assets still present: ${absent.map((a) => a.symbol).join(", ")}`);
  failures++;
}

await sql.end();
if (failures > 0) process.exit(1);
console.log("asset-seed.test.ts: OK");
