import type { BrokerId } from "./types.js";

export type Platform = "android" | "ios" | "desktop";

const RE_ANDROID = /Android/i;
const RE_IOS = /(iPhone|iPad|iPod)/i;

export function pickPlatform(userAgent: string | null | undefined): Platform {
  if (!userAgent) return "desktop";
  if (RE_IOS.test(userAgent)) return "ios";
  if (RE_ANDROID.test(userAgent)) return "android";
  return "desktop";
}

function slugify(symbol: string): string {
  return symbol.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export interface DeepLinkUrls {
  /** Native scheme — opens broker mobile app. */
  scheme: string | null;
  /** Web/desktop fallback. Always defined. */
  web: string;
}

/**
 * Builds deep-link URLs for a (broker, symbol) pair. `exchange` defaults to NSE
 * because the India universe is NSE-listed; pass "BSE" only for BSE-only names.
 */
export function buildBrokerDeepLink(args: {
  broker: BrokerId;
  symbol: string;
  exchange?: "NSE" | "BSE";
}): DeepLinkUrls {
  const symbol = args.symbol.toUpperCase();
  const exchange = args.exchange ?? "NSE";
  switch (args.broker) {
    case "zerodha":
      return {
        scheme: `kite://stocks/${exchange}/${symbol}`,
        web: `https://kite.zerodha.com/chart/web/ciq/${exchange}/${symbol}`,
      };
    case "groww":
      return {
        scheme: `groww://stocks/${symbol}`,
        web: `https://groww.in/stocks/${slugify(symbol)}`,
      };
    case "upstox":
      return {
        scheme: `upstox://stock?symbol=${encodeURIComponent(symbol)}&exchange=${exchange}`,
        web: `https://pro.upstox.com/equity/${exchange}/${symbol}`,
      };
    case "angelone":
      return {
        scheme: `smartapi://stock?symbol=${encodeURIComponent(symbol)}`,
        web: `https://www.angelone.in/stocks/${slugify(symbol)}`,
      };
  }
}

/** Picks the appropriate URL for the given platform. Mobile platforms prefer scheme. */
export function urlForPlatform(urls: DeepLinkUrls, platform: Platform): string {
  if ((platform === "android" || platform === "ios") && urls.scheme) return urls.scheme;
  return urls.web;
}
