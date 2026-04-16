import { normalizeFinnhubTrade } from "../normalizer.js";
import { setPrice } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick } from "@marketpulse/shared";

let ws: WebSocket | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;

const subscribedSymbols = new Set<string>();

export function connectFinnhub(): void {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    console.error("[Finnhub] No API key");
    return;
  }

  ws = new WebSocket(`wss://ws.finnhub.io?token=${apiKey}`);

  ws.onopen = () => {
    console.log("[Finnhub] Connected");
    reconnectAttempts = 0;
    for (const symbol of subscribedSymbols) {
      ws!.send(JSON.stringify({ type: "subscribe", symbol }));
    }
  };

  ws.onmessage = async (event) => {
    const data = JSON.parse(event.data as string);
    if (data.type === "trade" && data.data) {
      for (const trade of data.data) {
        const tick = normalizeFinnhubTrade(trade, "stock") as AssetTick;
        await setPrice(tick.symbol!, tick, 30);
        sseManager.broadcast(tick.symbol!, tick);
      }
    }
  };

  ws.onclose = () => {
    console.log("[Finnhub] Disconnected");
    scheduleReconnect();
  };

  ws.onerror = (err) => {
    console.error("[Finnhub] Error:", err);
  };
}

function scheduleReconnect(): void {
  const delay = Math.min(1000 * 2 ** reconnectAttempts + Math.random() * 1000, 30000);
  reconnectAttempts++;
  console.log(`[Finnhub] Reconnecting in ${Math.round(delay)}ms (attempt ${reconnectAttempts})`);
  reconnectTimeout = setTimeout(connectFinnhub, delay);
}

export function subscribeFinnhub(symbols: string[]): void {
  for (const symbol of symbols) {
    subscribedSymbols.add(symbol);
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "subscribe", symbol }));
    }
  }
}

export function disconnectFinnhub(): void {
  if (reconnectTimeout) clearTimeout(reconnectTimeout);
  ws?.close();
}
