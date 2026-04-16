"use client";
import { useEffect, useRef, useCallback } from "react";
import { useRealtimeStore } from "@/stores/realtime-store";

export function useSSEStream(symbols: string[]) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const updatePrice = useRealtimeStore((s) => s.updatePrice);
  const symbolsKey = symbols.join(",");

  const connect = useCallback(() => {
    if (symbols.length === 0) return;

    const url = `${process.env.NEXT_PUBLIC_REALTIME_URL}/sse?symbols=${symbolsKey}`;
    const es = new EventSource(url);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.symbol) {
          updatePrice(data.symbol, data);
        }
      } catch {
        /* ignore parse errors */
      }
    };

    es.onerror = () => {
      es.close();
      setTimeout(connect, 3000);
    };

    eventSourceRef.current = es;
  }, [symbolsKey, updatePrice, symbols.length]);

  useEffect(() => {
    connect();
    return () => {
      eventSourceRef.current?.close();
    };
  }, [connect]);
}
