"use client";
import { useRealtimeStore } from "@/stores/realtime-store";

export function useRealtimePrice(symbol: string) {
  const tick = useRealtimeStore((s) => s.prices.get(symbol));
  const direction = useRealtimeStore((s) => s.getPriceDirection(symbol));
  return { tick, direction };
}
