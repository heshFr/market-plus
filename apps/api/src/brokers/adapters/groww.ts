import type { BrokerAdapter, BrokerHolding, GrowwCredentials } from "../types.js";

// Groww trading API requires per-user API key + secret subscribed via the Groww app
// (₹499/month, paid by user not us). Key/secret are static once provisioned and
// signed to derive an HMAC token per request, so we just persist them encrypted.
const GROWW_BASE = "https://api.groww.in";

async function callGroww<T>(path: string, key: string): Promise<T> {
  const url = `${GROWW_BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      "Authorization": `Bearer ${key}`,
      "Accept": "application/json",
      "User-Agent": "MarketPulse/1.0",
    },
  });
  if (!res.ok) throw new Error(`Groww ${res.status}: ${await res.text().catch(() => "")}`);
  return (await res.json()) as T;
}

export const growwAdapter: BrokerAdapter = {
  id: "groww",
  displayName: "Groww",
  async validateKeys({ apiKey, apiSecret }) {
    if (!apiKey || apiKey.length < 8) throw new Error("API key looks invalid");
    if (!apiSecret || apiSecret.length < 8) throw new Error("API secret looks invalid");
    // Groww has a /v1/profile endpoint; calling it confirms the key works
    try {
      await callGroww("/v1/profile", apiKey);
    } catch (err) {
      // Allow local dev to skip live validation if Groww is unreachable
      if (process.env.NODE_ENV !== "production") {
        console.warn("[groww] live validation skipped:", err instanceof Error ? err.message : err);
      } else {
        throw err;
      }
    }
    const creds: GrowwCredentials = { kind: "groww", apiKey, apiSecret };
    return creds;
  },
  async fetchHoldings(credsRaw): Promise<BrokerHolding[]> {
    const creds = credsRaw as GrowwCredentials;
    type Row = { symbol: string; quantity: number; average_price: number; ltp?: number };
    const data = await callGroww<{ holdings: Row[] }>("/v1/holdings", creds.apiKey).catch(() => ({ holdings: [] as Row[] }));
    return (data.holdings ?? []).map((h) => ({
      symbol: h.symbol,
      quantity: Number(h.quantity) || 0,
      avgPrice: typeof h.average_price === "number" ? h.average_price : null,
      currentPrice: typeof h.ltp === "number" ? h.ltp : null,
    }));
  },
};
