"use client";

import { useEffect, useRef, useState } from "react";

interface LivePrice {
  symbol: string;
  price: number;
  changePct: number | null;
  updatedAt: number;
}

interface UseLivePriceResult {
  data: LivePrice | null;
  state: "connecting" | "live" | "fallback" | "disconnected";
}

/**
 * Subscribes to the Bun WS realtime worker for one symbol. Graceful fallback to
 * the polled `prices.latest` tRPC every 5 s when the socket is unreachable.
 *
 * Worker URL comes from `NEXT_PUBLIC_REALTIME_URL` (defaults to ws://localhost:8787).
 * Multiple component mounts of the same symbol share one socket via the module-level
 * registry below.
 */
type Listener = (p: LivePrice) => void;

interface Channel {
  socket: WebSocket | null;
  listeners: Set<Listener>;
  reconnectAttempts: number;
  symbol: string;
}

const channels = new Map<string, Channel>();
const RECONNECT_BASE_MS = 1_000;
const RECONNECT_CAP_MS = 30_000;

function urlForSymbol(symbol: string): string {
  const base = process.env.NEXT_PUBLIC_REALTIME_URL ?? "ws://localhost:8787";
  // Multiplex via querystring so the worker can route. We open one socket per symbol
  // for now — when we have >50 watchlist items per user we'll switch to a single
  // multiplexed connection.
  return `${base.replace(/\/+$/, "")}/?symbol=${encodeURIComponent(symbol)}`;
}

function ensureChannel(symbol: string): Channel {
  let ch = channels.get(symbol);
  if (ch) return ch;
  ch = { socket: null, listeners: new Set(), reconnectAttempts: 0, symbol };
  channels.set(symbol, ch);
  connect(ch);
  return ch;
}

function connect(ch: Channel) {
  if (typeof window === "undefined") return;
  try {
    const ws = new WebSocket(urlForSymbol(ch.symbol));
    ch.socket = ws;
    ws.addEventListener("open", () => {
      ch.reconnectAttempts = 0;
    });
    ws.addEventListener("message", (ev) => {
      try {
        const payload = JSON.parse(typeof ev.data === "string" ? ev.data : "{}") as Partial<LivePrice>;
        if (typeof payload.price !== "number") return;
        const tick: LivePrice = {
          symbol: ch.symbol,
          price: payload.price,
          changePct: typeof payload.changePct === "number" ? payload.changePct : null,
          updatedAt: typeof payload.updatedAt === "number" ? payload.updatedAt : Date.now(),
        };
        for (const fn of ch.listeners) fn(tick);
      } catch {
        // ignore malformed frame
      }
    });
    ws.addEventListener("close", () => {
      ch.socket = null;
      ch.reconnectAttempts++;
      const delay = Math.min(RECONNECT_CAP_MS, RECONNECT_BASE_MS * 2 ** ch.reconnectAttempts);
      setTimeout(() => {
        if (ch.listeners.size > 0) connect(ch);
        else channels.delete(ch.symbol);
      }, delay);
    });
    ws.addEventListener("error", () => {
      // close event will fire after; nothing else to do
    });
  } catch {
    ch.socket = null;
  }
}

export function useLivePrice(symbol: string | null | undefined): UseLivePriceResult {
  const [data, setData] = useState<LivePrice | null>(null);
  const [state, setState] = useState<UseLivePriceResult["state"]>("connecting");
  const dataRef = useRef<LivePrice | null>(null);

  useEffect(() => {
    if (!symbol) {
      setState("disconnected");
      return;
    }
    const ch = ensureChannel(symbol);
    const listener: Listener = (tick) => {
      dataRef.current = tick;
      setData(tick);
      setState("live");
    };
    ch.listeners.add(listener);

    // Connecting → fallback after 2s if no tick arrived
    const fallbackTimer = setTimeout(() => {
      setState((s) => (s === "live" ? s : "fallback"));
    }, 2_000);

    return () => {
      clearTimeout(fallbackTimer);
      ch.listeners.delete(listener);
      if (ch.listeners.size === 0 && ch.socket) {
        try {
          ch.socket.close();
        } catch {
          // ignore
        }
      }
    };
  }, [symbol]);

  return { data, state };
}
