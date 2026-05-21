import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

type Row = {
  symbol: string;
  name: string;
  type: string;              // equity | index | fx | commodity
  exchange: string | null;   // NSE | BSE | MCX | FX | null
  tier: number;              // 1 = top universe, 2 = secondary (stored in metadata jsonb)
};

const indices: Row[] = [
  { symbol: "NIFTY50", name: "Nifty 50", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "BANKNIFTY", name: "Nifty Bank", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYIT", name: "Nifty IT", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYAUTO", name: "Nifty Auto", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYPHARMA", name: "Nifty Pharma", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYFMCG", name: "Nifty FMCG", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYMETAL", name: "Nifty Metal", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYREALTY", name: "Nifty Realty", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYENERGY", name: "Nifty Energy", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "NIFTYMID100", name: "Nifty Midcap 100", type: "index", exchange: "NSE", tier: 1 },
  { symbol: "SENSEX", name: "BSE Sensex", type: "index", exchange: "BSE", tier: 1 },
];

const macros: Row[] = [
  { symbol: "INRUSD", name: "INR/USD", type: "fx", exchange: "FX", tier: 1 },
  { symbol: "BRENT", name: "Brent Crude", type: "commodity", exchange: "ICE", tier: 1 },
  { symbol: "WTI", name: "WTI Crude", type: "commodity", exchange: "NYMEX", tier: 1 },
  { symbol: "XAU", name: "Gold (spot)", type: "commodity", exchange: "FX", tier: 1 },
  { symbol: "MCXGOLD", name: "MCX Gold", type: "commodity", exchange: "MCX", tier: 1 },
];

// Nifty 50 — list as of 2026-04. Update annually as composition changes.
const nifty50: Row[] = [
  "RELIANCE","TCS","HDFCBANK","INFY","ICICIBANK","HINDUNILVR","ITC","SBIN","BHARTIARTL","KOTAKBANK",
  "LT","HCLTECH","ASIANPAINT","BAJFINANCE","AXISBANK","MARUTI","SUNPHARMA","TITAN","ULTRACEMCO","NESTLEIND",
  "WIPRO","ADANIENT","ONGC","NTPC","POWERGRID","M&M","TATAMOTORS","JSWSTEEL","TATASTEEL","HDFCLIFE",
  "BAJAJFINSV","BAJAJ-AUTO","HINDALCO","COALINDIA","TECHM","DRREDDY","CIPLA","DIVISLAB","BRITANNIA","GRASIM",
  "INDUSINDBK","SBILIFE","HEROMOTOCO","TATACONSUM","UPL","BPCL","EICHERMOT","APOLLOHOSP","ADANIPORTS","SHRIRAMFIN",
].map((sym) => ({ symbol: sym, name: sym, type: "equity", exchange: "NSE", tier: 1 }));

// Nifty Next 50 — abbreviated (50 symbols).
const niftyNext50: Row[] = [
  "ABB","ADANIGREEN","ADANIPOWER","ATGL","AMBUJACEM","BAJAJHLDNG","BANKBARODA","BERGEPAINT","BEL","BIOCON",
  "BOSCHLTD","CANBK","CHOLAFIN","COLPAL","DABUR","DLF","DMART","GAIL","GODREJCP","HAVELLS",
  "HAL","ICICIGI","ICICIPRULI","IGL","INDHOTEL","IOC","INDUSTOWER","JINDALSTEL","LICI","LODHA",
  "MARICO","MOTHERSON","MUTHOOTFIN","NHPC","NMDC","OFSS","PIDILITIND","PIIND","PFC","PNB",
  "RECLTD","SAIL","SHREECEM","SIEMENS","SRF","TATAPOWER","TORNTPHARMA","TRENT","TVSMOTOR","ZEEL",
].map((sym) => ({ symbol: sym, name: sym, type: "equity", exchange: "NSE", tier: 2 }));

// Bank Nifty constituents not already in Nifty 50.
const bankNiftyExtras: Row[] = [
  "FEDERALBNK","IDFCFIRSTB","BANDHANBNK","AUBANK","RBLBANK","PNB",
].map((sym) => ({ symbol: sym, name: sym, type: "equity", exchange: "NSE", tier: 2 }));

const allRows = [...indices, ...macros, ...nifty50, ...niftyNext50, ...bankNiftyExtras];

await sql.begin(async (tx) => {
  // Replace strategy: delete US/crypto rows, then upsert India-first.
  // Keep any India rows that may already be present (will be overwritten on upsert).
  await tx`
    DELETE FROM assets
    WHERE type = 'crypto'
       OR (type = 'equity' AND exchange NOT IN ('NSE','BSE'))
       OR symbol IN ('AAPL','GOOGL','TSLA','MSFT','META','AMZN','NVDA','BTC-USD','ETH-USD','SPX','DJI');
  `;

  for (const r of allRows) {
    await tx`
      INSERT INTO assets (symbol, name, type, exchange, metadata)
      VALUES (${r.symbol}, ${r.name}, ${r.type}, ${r.exchange}, ${JSON.stringify({ tier: r.tier })}::jsonb)
      ON CONFLICT (symbol) DO UPDATE SET
        name = EXCLUDED.name,
        type = EXCLUDED.type,
        exchange = EXCLUDED.exchange,
        metadata = EXCLUDED.metadata;
    `;
  }
});

await sql.end();
console.log(`seeded ${allRows.length} India-first assets`);
