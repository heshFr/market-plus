import type { BrokerAdapter, BrokerHolding, AngelOneCredentials } from "../types.js";

// Angel One SmartAPI: not OAuth; user provides client code + password + TOTP.
// We delegate the login UX to a simple modal that posts these fields, then call
// /loginByPassword to get a JWT. JWT lasts ~24h, refresh token can renew.
const SMART_API = "https://apiconnect.angelbroking.com/rest";

function appCreds() {
  const apiKey = process.env.ANGELONE_API_KEY;
  if (!apiKey) throw new Error("ANGELONE_API_KEY not set");
  return { apiKey };
}

const angelHeaders = {
  "Content-Type": "application/json",
  "Accept": "application/json",
  "X-UserType": "USER",
  "X-SourceID": "WEB",
  "X-PrivateKey": "",
};

export const angeloneAdapter: BrokerAdapter = {
  id: "angelone",
  displayName: "Angel One",
  async validateKeys({ apiKey, apiSecret }) {
    // For Angel we abuse the validateKeys flow: apiKey = clientCode, apiSecret = pin|totp pipe-joined.
    const [clientCode] = [apiKey];
    const [pin, totp] = apiSecret.split("|");
    if (!pin || !totp) throw new Error("Provide PIN and TOTP separated by | in the secret field");
    const { apiKey: privateKey } = appCreds();

    const res = await fetch(`${SMART_API}/auth/angelbroking/user/v1/loginByPassword`, {
      method: "POST",
      headers: { ...angelHeaders, "X-PrivateKey": privateKey },
      body: JSON.stringify({ clientcode: clientCode, password: pin, totp }),
    });
    if (!res.ok) throw new Error(`AngelOne login failed: ${res.status}`);
    const json = (await res.json()) as {
      data?: { jwtToken: string; refreshToken: string; feedToken?: string };
    };
    if (!json.data?.jwtToken) throw new Error("AngelOne returned no JWT");
    const creds: AngelOneCredentials = {
      kind: "angelone",
      apiKey: privateKey,
      jwtToken: json.data.jwtToken,
      refreshToken: json.data.refreshToken,
      feedToken: json.data.feedToken,
    };
    return creds;
  },
  async fetchHoldings(credsRaw): Promise<BrokerHolding[]> {
    const creds = credsRaw as AngelOneCredentials;
    const res = await fetch(`${SMART_API}/secure/angelbroking/portfolio/v1/getHolding`, {
      method: "GET",
      headers: {
        ...angelHeaders,
        "X-PrivateKey": creds.apiKey,
        "Authorization": `Bearer ${creds.jwtToken}`,
      },
    });
    if (!res.ok) throw new Error(`AngelOne holdings failed: ${res.status}`);
    type Row = {
      tradingsymbol: string;
      quantity: number;
      averageprice: number;
      ltp: number;
    };
    const json = (await res.json()) as { data?: Row[] };
    return (json.data ?? []).map((h) => ({
      symbol: h.tradingsymbol,
      quantity: Number(h.quantity) || 0,
      avgPrice: Number(h.averageprice) || null,
      currentPrice: Number(h.ltp) || null,
    }));
  },
};
