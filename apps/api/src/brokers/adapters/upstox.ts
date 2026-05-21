import type { BrokerAdapter, BrokerHolding, UpstoxCredentials } from "../types.js";

// Upstox API v2: standard OAuth 2.0 authorisation code flow.
const AUTH = "https://api.upstox.com/v2/login/authorization/dialog";
const TOKEN = "https://api.upstox.com/v2/login/authorization/token";
const API = "https://api.upstox.com/v2";

function appCreds() {
  const apiKey = process.env.UPSTOX_API_KEY;
  const apiSecret = process.env.UPSTOX_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("UPSTOX_API_KEY / UPSTOX_API_SECRET not set");
  return { apiKey, apiSecret };
}

export const upstoxAdapter: BrokerAdapter = {
  id: "upstox",
  displayName: "Upstox",
  buildAuthUrl(state, redirectUri) {
    const { apiKey } = appCreds();
    const params = new URLSearchParams({
      response_type: "code",
      client_id: apiKey,
      redirect_uri: redirectUri,
      state,
    });
    return `${AUTH}?${params.toString()}`;
  },
  async exchangeCode({ code, redirectUri }) {
    const { apiKey, apiSecret } = appCreds();
    const body = new URLSearchParams({
      code,
      client_id: apiKey,
      client_secret: apiSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    });
    const res = await fetch(TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
      body,
    });
    if (!res.ok) throw new Error(`Upstox exchange failed: ${res.status}`);
    const json = (await res.json()) as { access_token: string; expires_in?: number };
    if (!json.access_token) throw new Error("Upstox returned no access_token");
    const creds: UpstoxCredentials = {
      kind: "upstox",
      accessToken: json.access_token,
      expiresAt: json.expires_in ? new Date(Date.now() + json.expires_in * 1000).toISOString() : undefined,
    };
    return creds;
  },
  async fetchHoldings(credsRaw): Promise<BrokerHolding[]> {
    const creds = credsRaw as UpstoxCredentials;
    const res = await fetch(`${API}/portfolio/long-term-holdings`, {
      headers: { "Authorization": `Bearer ${creds.accessToken}`, "Accept": "application/json" },
    });
    if (!res.ok) throw new Error(`Upstox holdings failed: ${res.status}`);
    type Row = { trading_symbol: string; quantity: number; average_price: number; last_price: number };
    const json = (await res.json()) as { data?: Row[] };
    return (json.data ?? []).map((h) => ({
      symbol: h.trading_symbol,
      quantity: Number(h.quantity) || 0,
      avgPrice: Number(h.average_price) || null,
      currentPrice: Number(h.last_price) || null,
    }));
  },
};
