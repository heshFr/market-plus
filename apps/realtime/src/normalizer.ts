import type { AssetTick, AssetType } from "@marketpulse/shared";

interface RawFinnhubTrade {
  s: string;
  p: number;
  v: number;
  t: number;
}

interface RawYahooQuote {
  symbol: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  regularMarketVolume: number;
  regularMarketDayHigh: number;
  regularMarketDayLow: number;
  regularMarketOpen: number;
  regularMarketPreviousClose: number;
  marketCap?: number;
}

interface RawCoinGeckoCoin {
  id: string;
  symbol: string;
  current_price: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  total_volume: number;
  high_24h: number;
  low_24h: number;
  market_cap: number;
}

interface RawTwelveDataQuote {
  symbol: string;
  close: string;
  change: string;
  percent_change: string;
  volume: string;
  open: string;
  high: string;
  low: string;
  previous_close: string;
}

export function normalizeFinnhubTrade(trade: RawFinnhubTrade, assetType: AssetType): Partial<AssetTick> {
  return {
    symbol: trade.s,
    price: trade.p,
    volume: trade.v,
    timestamp: trade.t,
    source: "finnhub",
    assetType,
  };
}

export function normalizeYahooQuote(quote: RawYahooQuote, assetType: AssetType): AssetTick {
  return {
    symbol: quote.symbol,
    price: quote.regularMarketPrice,
    change: quote.regularMarketChange,
    changePct: quote.regularMarketChangePercent,
    volume: quote.regularMarketVolume,
    high24h: quote.regularMarketDayHigh,
    low24h: quote.regularMarketDayLow,
    open: quote.regularMarketOpen,
    previousClose: quote.regularMarketPreviousClose,
    marketCap: quote.marketCap ?? null,
    timestamp: Date.now(),
    source: "yahoo",
    assetType,
  };
}

export function normalizeCoinGecko(coin: RawCoinGeckoCoin): AssetTick {
  const symbol = `${coin.symbol.toUpperCase()}-USD`;
  return {
    symbol,
    price: coin.current_price,
    change: coin.price_change_24h,
    changePct: coin.price_change_percentage_24h,
    volume: coin.total_volume,
    high24h: coin.high_24h,
    low24h: coin.low_24h,
    open: coin.current_price - coin.price_change_24h,
    previousClose: coin.current_price - coin.price_change_24h,
    marketCap: coin.market_cap,
    timestamp: Date.now(),
    source: "coingecko",
    assetType: "crypto",
  };
}

export function normalizeTwelveData(quote: RawTwelveDataQuote, assetType: AssetType): AssetTick {
  return {
    symbol: quote.symbol,
    price: parseFloat(quote.close),
    change: parseFloat(quote.change),
    changePct: parseFloat(quote.percent_change),
    volume: parseInt(quote.volume) || 0,
    high24h: parseFloat(quote.high),
    low24h: parseFloat(quote.low),
    open: parseFloat(quote.open),
    previousClose: parseFloat(quote.previous_close),
    marketCap: null,
    timestamp: Date.now(),
    source: "twelvedata",
    assetType,
  };
}
