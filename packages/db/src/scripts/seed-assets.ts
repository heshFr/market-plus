import postgres from "postgres";

type Asset = {
  symbol: string;
  name: string;
  type: "crypto" | "stock" | "index" | "commodity" | "forex" | "macro";
  exchange?: string;
  sector?: string;
  country?: string;
};

// Tier 1 — top 30 cryptocurrencies by market cap (per spec §4.1)
const CRYPTO: Asset[] = [
  { symbol: "BTC", name: "Bitcoin", type: "crypto" },
  { symbol: "ETH", name: "Ethereum", type: "crypto" },
  { symbol: "USDT", name: "Tether", type: "crypto" },
  { symbol: "BNB", name: "BNB", type: "crypto" },
  { symbol: "SOL", name: "Solana", type: "crypto" },
  { symbol: "USDC", name: "USD Coin", type: "crypto" },
  { symbol: "XRP", name: "XRP", type: "crypto" },
  { symbol: "DOGE", name: "Dogecoin", type: "crypto" },
  { symbol: "TON", name: "Toncoin", type: "crypto" },
  { symbol: "ADA", name: "Cardano", type: "crypto" },
  { symbol: "AVAX", name: "Avalanche", type: "crypto" },
  { symbol: "TRX", name: "TRON", type: "crypto" },
  { symbol: "DOT", name: "Polkadot", type: "crypto" },
  { symbol: "LINK", name: "Chainlink", type: "crypto" },
  { symbol: "MATIC", name: "Polygon", type: "crypto" },
  { symbol: "SHIB", name: "Shiba Inu", type: "crypto" },
  { symbol: "BCH", name: "Bitcoin Cash", type: "crypto" },
  { symbol: "LTC", name: "Litecoin", type: "crypto" },
  { symbol: "NEAR", name: "NEAR Protocol", type: "crypto" },
  { symbol: "UNI", name: "Uniswap", type: "crypto" },
  { symbol: "ICP", name: "Internet Computer", type: "crypto" },
  { symbol: "APT", name: "Aptos", type: "crypto" },
  { symbol: "DAI", name: "Dai", type: "crypto" },
  { symbol: "LEO", name: "UNUS SED LEO", type: "crypto" },
  { symbol: "ETC", name: "Ethereum Classic", type: "crypto" },
  { symbol: "ATOM", name: "Cosmos", type: "crypto" },
  { symbol: "XLM", name: "Stellar", type: "crypto" },
  { symbol: "OKB", name: "OKB", type: "crypto" },
  { symbol: "FIL", name: "Filecoin", type: "crypto" },
  { symbol: "ARB", name: "Arbitrum", type: "crypto" },
];

// Tier 1 — top 50 US large-cap equities
const US_STOCKS: Asset[] = [
  { symbol: "AAPL", name: "Apple Inc.", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "MSFT", name: "Microsoft Corporation", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "NVDA", name: "NVIDIA Corporation", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "GOOGL", name: "Alphabet Inc. (Class A)", type: "stock", exchange: "NASDAQ", sector: "Communication", country: "US" },
  { symbol: "AMZN", name: "Amazon.com Inc.", type: "stock", exchange: "NASDAQ", sector: "Consumer Discretionary", country: "US" },
  { symbol: "META", name: "Meta Platforms Inc.", type: "stock", exchange: "NASDAQ", sector: "Communication", country: "US" },
  { symbol: "TSLA", name: "Tesla Inc.", type: "stock", exchange: "NASDAQ", sector: "Consumer Discretionary", country: "US" },
  { symbol: "BRK.B", name: "Berkshire Hathaway (Class B)", type: "stock", exchange: "NYSE", sector: "Financials", country: "US" },
  { symbol: "LLY", name: "Eli Lilly and Company", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "AVGO", name: "Broadcom Inc.", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "JPM", name: "JPMorgan Chase & Co.", type: "stock", exchange: "NYSE", sector: "Financials", country: "US" },
  { symbol: "V", name: "Visa Inc.", type: "stock", exchange: "NYSE", sector: "Financials", country: "US" },
  { symbol: "UNH", name: "UnitedHealth Group", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "XOM", name: "Exxon Mobil Corporation", type: "stock", exchange: "NYSE", sector: "Energy", country: "US" },
  { symbol: "MA", name: "Mastercard Incorporated", type: "stock", exchange: "NYSE", sector: "Financials", country: "US" },
  { symbol: "PG", name: "Procter & Gamble", type: "stock", exchange: "NYSE", sector: "Consumer Staples", country: "US" },
  { symbol: "JNJ", name: "Johnson & Johnson", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "HD", name: "Home Depot", type: "stock", exchange: "NYSE", sector: "Consumer Discretionary", country: "US" },
  { symbol: "COST", name: "Costco Wholesale", type: "stock", exchange: "NASDAQ", sector: "Consumer Staples", country: "US" },
  { symbol: "ABBV", name: "AbbVie Inc.", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "MRK", name: "Merck & Co.", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "NFLX", name: "Netflix Inc.", type: "stock", exchange: "NASDAQ", sector: "Communication", country: "US" },
  { symbol: "CVX", name: "Chevron Corporation", type: "stock", exchange: "NYSE", sector: "Energy", country: "US" },
  { symbol: "PEP", name: "PepsiCo Inc.", type: "stock", exchange: "NASDAQ", sector: "Consumer Staples", country: "US" },
  { symbol: "AMD", name: "Advanced Micro Devices", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "CRM", name: "Salesforce Inc.", type: "stock", exchange: "NYSE", sector: "Technology", country: "US" },
  { symbol: "ADBE", name: "Adobe Inc.", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "BAC", name: "Bank of America", type: "stock", exchange: "NYSE", sector: "Financials", country: "US" },
  { symbol: "KO", name: "Coca-Cola Company", type: "stock", exchange: "NYSE", sector: "Consumer Staples", country: "US" },
  { symbol: "WMT", name: "Walmart Inc.", type: "stock", exchange: "NYSE", sector: "Consumer Staples", country: "US" },
  { symbol: "MCD", name: "McDonald's Corporation", type: "stock", exchange: "NYSE", sector: "Consumer Discretionary", country: "US" },
  { symbol: "TMO", name: "Thermo Fisher Scientific", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "CSCO", name: "Cisco Systems", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "ACN", name: "Accenture plc", type: "stock", exchange: "NYSE", sector: "Technology", country: "US" },
  { symbol: "ABT", name: "Abbott Laboratories", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "DHR", name: "Danaher Corporation", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "LIN", name: "Linde plc", type: "stock", exchange: "NYSE", sector: "Materials", country: "US" },
  { symbol: "INTC", name: "Intel Corporation", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "WFC", name: "Wells Fargo & Company", type: "stock", exchange: "NYSE", sector: "Financials", country: "US" },
  { symbol: "DIS", name: "Walt Disney Company", type: "stock", exchange: "NYSE", sector: "Communication", country: "US" },
  { symbol: "VZ", name: "Verizon Communications", type: "stock", exchange: "NYSE", sector: "Communication", country: "US" },
  { symbol: "ORCL", name: "Oracle Corporation", type: "stock", exchange: "NYSE", sector: "Technology", country: "US" },
  { symbol: "TXN", name: "Texas Instruments", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "PM", name: "Philip Morris International", type: "stock", exchange: "NYSE", sector: "Consumer Staples", country: "US" },
  { symbol: "QCOM", name: "Qualcomm Inc.", type: "stock", exchange: "NASDAQ", sector: "Technology", country: "US" },
  { symbol: "NEE", name: "NextEra Energy", type: "stock", exchange: "NYSE", sector: "Utilities", country: "US" },
  { symbol: "AMGN", name: "Amgen Inc.", type: "stock", exchange: "NASDAQ", sector: "Healthcare", country: "US" },
  { symbol: "IBM", name: "IBM Corporation", type: "stock", exchange: "NYSE", sector: "Technology", country: "US" },
  { symbol: "PFE", name: "Pfizer Inc.", type: "stock", exchange: "NYSE", sector: "Healthcare", country: "US" },
  { symbol: "GE", name: "General Electric", type: "stock", exchange: "NYSE", sector: "Industrials", country: "US" },
];

// Tier 1 — 10 global indices
const INDICES: Asset[] = [
  { symbol: "SPX", name: "S&P 500", type: "index", country: "US" },
  { symbol: "NDX", name: "NASDAQ 100", type: "index", country: "US" },
  { symbol: "DJI", name: "Dow Jones Industrial Average", type: "index", country: "US" },
  { symbol: "FTSE", name: "FTSE 100", type: "index", country: "GB" },
  { symbol: "N225", name: "Nikkei 225", type: "index", country: "JP" },
  { symbol: "HSI", name: "Hang Seng", type: "index", country: "HK" },
  { symbol: "NIFTY", name: "Nifty 50", type: "index", country: "IN" },
  { symbol: "SENSEX", name: "BSE Sensex", type: "index", country: "IN" },
  { symbol: "DAX", name: "DAX", type: "index", country: "DE" },
  { symbol: "CAC", name: "CAC 40", type: "index", country: "FR" },
];

// Tier 1 — key macro instruments
const MACRO: Asset[] = [
  { symbol: "GOLD", name: "Gold (spot)", type: "commodity" },
  { symbol: "WTI", name: "Crude Oil WTI", type: "commodity" },
  { symbol: "DXY", name: "US Dollar Index", type: "macro" },
  { symbol: "US10Y", name: "US 10-Year Treasury Yield", type: "macro" },
];

const ALL: Asset[] = [...CRYPTO, ...US_STOCKS, ...INDICES, ...MACRO];

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

console.log(`Seeding ${ALL.length} Tier 1 assets...`);
let inserted = 0;
for (const a of ALL) {
  const result = await sql`
    INSERT INTO assets (symbol, name, type, exchange, sector, country)
    VALUES (${a.symbol}, ${a.name}, ${a.type}, ${a.exchange ?? null}, ${a.sector ?? null}, ${a.country ?? null})
    ON CONFLICT (symbol) DO UPDATE SET
      name = EXCLUDED.name,
      type = EXCLUDED.type,
      exchange = EXCLUDED.exchange,
      sector = EXCLUDED.sector,
      country = EXCLUDED.country
    RETURNING id;
  `;
  inserted += result.length;
}
console.log(`Done: ${inserted} rows upserted.`);

const total = await sql<{ c: string }[]>`SELECT count(*)::text AS c FROM assets`;
console.log(`Total assets in DB: ${total[0]?.c ?? 0}`);

await sql.end();
