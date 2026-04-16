import yahooFinance from "yahoo-finance2";
import { normalizeYahooQuote } from "../normalizer.js";
import { setPricesBatch } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick, AssetType } from "@marketpulse/shared";

interface SymbolConfig {
  symbol: string;
  type: AssetType;
}

const symbolConfigs: SymbolConfig[] = [
  { symbol: "^GSPC", type: "index" },
  { symbol: "^DJI", type: "index" },
  { symbol: "^IXIC", type: "index" },
  { symbol: "^FTSE", type: "index" },
  { symbol: "^N225", type: "index" },
  { symbol: "^HSI", type: "index" },
  { symbol: "^GDAXI", type: "index" },
  { symbol: "GC=F", type: "commodity" },
  { symbol: "SI=F", type: "commodity" },
  { symbol: "CL=F", type: "commodity" },
  { symbol: "NG=F", type: "commodity" },
  { symbol: "TSM", type: "stock" },
  { symbol: "NVO", type: "stock" },
  { symbol: "ASML", type: "stock" },
  { symbol: "SAP", type: "stock" },
];

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export async function fetchYahooQuotes(): Promise<void> {
  try {
    const symbols = symbolConfigs.map((s) => s.symbol);
    const results = await yahooFinance.quote(symbols);
    const quotes = Array.isArray(results) ? results : [results];

    const priceMap = new Map<string, AssetTick>();
    for (const quote of quotes) {
      if (!quote || !quote.regularMarketPrice) continue;
      const config = symbolConfigs.find((s) => s.symbol === quote.symbol);
      const tick = normalizeYahooQuote(
        quote as Parameters<typeof normalizeYahooQuote>[0],
        config?.type ?? "stock",
      );
      priceMap.set(tick.symbol, tick);
      sseManager.broadcast(tick.symbol, tick);
    }

    await setPricesBatch(priceMap, 60);
    console.log(`[Yahoo] Updated ${priceMap.size} quotes`);
  } catch (err) {
    console.error("[Yahoo] Fetch error:", err);
  }
}

export function startYahooPolling(intervalMs: number = 15_000): void {
  fetchYahooQuotes();
  pollingInterval = setInterval(fetchYahooQuotes, intervalMs);
}

export function stopYahooPolling(): void {
  if (pollingInterval) clearInterval(pollingInterval);
}
