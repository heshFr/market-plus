import { normalizeCoinGecko } from "../normalizer.js";
import { setPricesBatch } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick } from "@marketpulse/shared";

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export async function fetchCoinGeckoMarkets(): Promise<void> {
  try {
    const url =
      "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h";
    const response = await fetch(url);
    if (!response.ok) throw new Error(`CoinGecko API error: ${response.status}`);

    const coins = (await response.json()) as Parameters<typeof normalizeCoinGecko>[0][];
    const priceMap = new Map<string, AssetTick>();

    for (const coin of coins) {
      const tick = normalizeCoinGecko(coin);
      priceMap.set(tick.symbol, tick);
      sseManager.broadcast(tick.symbol, tick);
    }

    await setPricesBatch(priceMap, 120);
    console.log(`[CoinGecko] Updated ${priceMap.size} coins`);
  } catch (err) {
    console.error("[CoinGecko] Fetch error:", err);
  }
}

export function startCoinGeckoPolling(intervalMs: number = 60_000): void {
  fetchCoinGeckoMarkets();
  pollingInterval = setInterval(fetchCoinGeckoMarkets, intervalMs);
}

export function stopCoinGeckoPolling(): void {
  if (pollingInterval) clearInterval(pollingInterval);
}
