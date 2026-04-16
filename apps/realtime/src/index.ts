import { handleSSEConnection } from "./sse/handlers.js";
import { handleWSOpen, handleWSMessage, handleWSClose } from "./ws/handlers.js";
import type { WSClientData } from "./ws/manager.js";
import { connectFinnhub, subscribeFinnhub } from "./sources/finnhub.js";
import { startYahooPolling } from "./sources/yahoo-finance.js";
import { startCoinGeckoPolling } from "./sources/coingecko.js";
import { startTwelveDataPolling } from "./sources/twelve-data.js";
import { startDBFlush } from "./fan-out.js";
import { sseManager } from "./sse/manager.js";
import { wsManager } from "./ws/manager.js";
import { randomUUID } from "crypto";

const PORT = parseInt(process.env.PORT ?? "3002");

const server = Bun.serve<WSClientData, never>({
  port: PORT,

  fetch(req, server) {
    const url = new URL(req.url);

    if (req.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": process.env.NEXT_PUBLIC_APP_URL ?? "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    if (url.pathname === "/sse") {
      return handleSSEConnection(req);
    }

    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req, {
        data: { id: randomUUID(), userId: null, symbols: new Set() },
      });
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    if (url.pathname === "/health") {
      return Response.json({
        status: "ok",
        sseClients: sseManager.getClientCount(),
        wsClients: wsManager.getClientCount(),
        subscribedSymbols: sseManager.getSubscribedSymbols().length,
        timestamp: Date.now(),
      });
    }

    return new Response("Not found", { status: 404 });
  },

  websocket: {
    open: handleWSOpen,
    message: handleWSMessage,
    close: handleWSClose,
  },
});

console.log(`[Realtime] Starting server on port ${server.port}`);
connectFinnhub();
subscribeFinnhub(["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "META", "NFLX", "AMD", "INTC"]);
startYahooPolling(15_000);
startCoinGeckoPolling(60_000);
startTwelveDataPolling(30_000);
startDBFlush(60_000);

console.log(`[Realtime] All data sources connected`);
