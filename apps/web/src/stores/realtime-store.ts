import { create } from "zustand";
import type { AssetTick } from "@marketpulse/shared";

interface RealtimeState {
  prices: Map<string, AssetTick>;
  previousPrices: Map<string, number>;
  updatePrice: (symbol: string, tick: AssetTick) => void;
  getPrice: (symbol: string) => AssetTick | undefined;
  getPriceDirection: (symbol: string) => "up" | "down" | "neutral";
}

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  prices: new Map(),
  previousPrices: new Map(),

  updatePrice: (symbol, tick) => {
    set((state) => {
      const newPrices = new Map(state.prices);
      const newPrevious = new Map(state.previousPrices);
      const current = state.prices.get(symbol);
      if (current) newPrevious.set(symbol, current.price);
      newPrices.set(symbol, tick);
      return { prices: newPrices, previousPrices: newPrevious };
    });
  },

  getPrice: (symbol) => get().prices.get(symbol),

  getPriceDirection: (symbol) => {
    const current = get().prices.get(symbol);
    const previous = get().previousPrices.get(symbol);
    if (!current || !previous) return "neutral";
    if (current.price > previous) return "up";
    if (current.price < previous) return "down";
    return "neutral";
  },
}));
