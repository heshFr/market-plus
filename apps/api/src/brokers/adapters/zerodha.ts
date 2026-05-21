import { createHash } from "node:crypto";
import type { BrokerAdapter, BrokerHolding, ZerodhaCredentials } from "../types.js";

// Zerodha Kite Connect: standard OAuth-style "request token → access token" flow.
// Tokens expire at ~6:00 IST every morning; users must reauthorise daily.
const KITE_LOGIN = "https://kite.zerodha.com/connect/login";
const KITE_API = "https://api.kite.trade";

function appCreds() {
  const apiKey = process.env.ZERODHA_API_KEY;
  const apiSecret = process.env.ZERODHA_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("ZERODHA_API_KEY / ZERODHA_API_SECRET not set");
  return { apiKey, apiSecret };
}

export const zerodhaAdapter: BrokerAdapter = {
  id: "zerodha",
  displayName: "Zerodha",
  buildAuthUrl(state) {
    const { apiKey } = appCreds();
    const params = new URLSearchParams({ api_key: apiKey, v: "3" });
    return `${KITE_LOGIN}?${params.toString()}&state=${encodeURIComponent(state)}`;
  },
  async exchangeCode({ code }) {
    // Kite's "code" is request_token; exchange via /session/token
    const { apiKey, apiSecret } = appCreds();
    const checksum = createHash("sha256").update(`${apiKey}${code}${apiSecret}`).digest("hex");
    const body = new URLSearchParams({ api_key: apiKey, request_token: code, checksum });
    const res = await fetch(`${KITE_API}/session/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Kite-Version": "3" },
      body,
    });
    if (!res.ok) throw new Error(`Zerodha exchange failed: ${res.status} ${await res.text().catch(() => "")}`);
    const json = (await res.json()) as { data?: { access_token: string; public_token?: string } };
    if (!json.data?.access_token) throw new Error("Zerodha returned no access_token");
    const creds: ZerodhaCredentials = {
      kind: "zerodha",
      apiKey,
      apiSecret,
      accessToken: json.data.access_token,
      publicToken: json.data.public_token,
      loginAt: new Date().toISOString(),
    };
    return creds;
  },
  async fetchHoldings(credsRaw): Promise<BrokerHolding[]> {
    const creds = credsRaw as ZerodhaCredentials;
    const res = await fetch(`${KITE_API}/portfolio/holdings`, {
      headers: {
        "X-Kite-Version": "3",
        "Authorization": `token ${creds.apiKey}:${creds.accessToken}`,
      },
    });
    if (!res.ok) throw new Error(`Zerodha holdings failed: ${res.status}`);
    type Row = { tradingsymbol: string; quantity: number; average_price: number; last_price: number };
    const json = (await res.json()) as { data?: Row[] };
    return (json.data ?? []).map((h) => ({
      symbol: h.tradingsymbol,
      quantity: Number(h.quantity) || 0,
      avgPrice: Number(h.average_price) || null,
      currentPrice: Number(h.last_price) || null,
    }));
  },
};
