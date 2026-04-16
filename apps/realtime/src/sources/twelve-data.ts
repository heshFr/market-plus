import { normalizeTwelveData } from "../normalizer.js";
import { setPricesBatch } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick, AssetType } from "@marketpulse/shared";

const FOREX_PAIRS = ["EUR/USD", "GBP/USD", "USD/JPY", "USD/CHF", "AUD/USD", "USD/CAD", "NZD/USD"];

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export async function fetchTwelveDataQuotes(): Promise<void> {
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) return;

  try {
    const symbols = FOREX_PAIRS.join(",");
    const url = `https://api.twelvedata.com/quote?symbol=${symbols}&apikey=${apiKey}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Twelve Data API error: ${response.status}`);

    const data = (await response.json()) as Record<string, unknown>;
    const priceMap = new Map<string, AssetTick>();

    for (const [symbol, quote] of Object.entries(data)) {
      if (typeof quote !== "object" || !quote) continue;
      const tick = normalizeTwelveData(
        quote as Parameters<typeof normalizeTwelveData>[0],
        "forex" as AssetType,
      );
      priceMap.set(symbol, tick);
      sseManager.broadcast(symbol, tick);
    }

    await setPricesBatch(priceMap, 60);
    console.log(`[TwelveData] Updated ${priceMap.size} forex pairs`);
  } catch (err) {
    console.error("[TwelveData] Fetch error:", err);
  }
}

export function startTwelveDataPolling(intervalMs: number = 30_000): void {
  fetchTwelveDataQuotes();
  pollingInterval = setInterval(fetchTwelveDataQuotes, intervalMs);
}

export function stopTwelveDataPolling(): void {
  if (pollingInterval) clearInterval(pollingInterval);
}
