import type { AssetType } from "../constants/asset-types.js";

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string | null;
  sector: string | null;
  country: string | null;
  logoUrl: string | null;
  metadata: Record<string, unknown>;
}

export interface AssetTick {
  symbol: string;
  price: number;
  change: number;
  changePct: number;
  volume: number;
  high24h: number;
  low24h: number;
  open: number;
  previousClose: number;
  marketCap: number | null;
  timestamp: number;
  source: "finnhub" | "yahoo" | "twelvedata" | "coingecko";
  assetType: AssetType;
}

export interface AssetQuote extends Asset {
  tick: AssetTick | null;
}

export interface OHLCVCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type CandleInterval = "1m" | "5m" | "15m" | "1h" | "4h" | "1d" | "1w" | "1M";

export interface AssetSearchResult {
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string | null;
}
