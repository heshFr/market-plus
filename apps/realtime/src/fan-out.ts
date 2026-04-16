import type { AssetTick } from "@marketpulse/shared";
import { setPrice } from "./redis.js";
import { sseManager } from "./sse/manager.js";
import { db } from "@marketpulse/db";
import { assetPrices } from "@marketpulse/db/schema";

const priceBuffer = new Map<string, AssetTick>();
let flushInterval: ReturnType<typeof setInterval> | null = null;

export function onPriceTick(tick: AssetTick): void {
  setPrice(tick.symbol, tick, tick.assetType === "crypto" ? 120 : 30);
  sseManager.broadcast(tick.symbol, tick);
  priceBuffer.set(tick.symbol, tick);
}

export function startDBFlush(intervalMs: number = 60_000): void {
  flushInterval = setInterval(async () => {
    if (priceBuffer.size === 0) return;

    const ticks = Array.from(priceBuffer.values());
    priceBuffer.clear();

    try {
      await db.insert(assetPrices).values(
        ticks.map((t) => ({
          symbol: t.symbol,
          price: t.price,
          open: t.open,
          high: t.high24h,
          low: t.low24h,
          close: t.price,
          volume: t.volume,
          changePct: t.changePct,
          timestamp: new Date(t.timestamp),
        })),
      );
    } catch (err) {
      console.error("[DB Flush] Error persisting prices:", err);
    }
  }, intervalMs);
}

export function stopDBFlush(): void {
  if (flushInterval) clearInterval(flushInterval);
}
