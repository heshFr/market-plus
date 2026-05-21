import type { BrokerAdapter, BrokerId } from "./types.js";
import { growwAdapter } from "./adapters/groww.js";
import { zerodhaAdapter } from "./adapters/zerodha.js";
import { upstoxAdapter } from "./adapters/upstox.js";
import { angeloneAdapter } from "./adapters/angelone.js";

const REGISTRY: Record<BrokerId, BrokerAdapter> = {
  groww: growwAdapter,
  zerodha: zerodhaAdapter,
  upstox: upstoxAdapter,
  angelone: angeloneAdapter,
};

export function getAdapter(id: BrokerId): BrokerAdapter {
  return REGISTRY[id];
}

export const SUPPORTED_BROKERS: Array<{ id: BrokerId; displayName: string; flow: "oauth" | "keys" }> = [
  { id: "groww", displayName: "Groww", flow: "keys" },
  { id: "zerodha", displayName: "Zerodha", flow: "oauth" },
  { id: "upstox", displayName: "Upstox", flow: "oauth" },
  { id: "angelone", displayName: "Angel One", flow: "keys" },
];

export type { BrokerAdapter, BrokerId, BrokerHolding, BrokerCredentials } from "./types.js";
export { encryptCredentials, decryptCredentials } from "./crypto.js";
export { buildBrokerDeepLink, urlForPlatform, pickPlatform } from "./deep-link.js";
export type { Platform, DeepLinkUrls } from "./deep-link.js";
