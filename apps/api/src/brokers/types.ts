export type BrokerId = "groww" | "zerodha" | "upstox" | "angelone";

export type BrokerHolding = {
  symbol: string;
  quantity: number;
  avgPrice: number | null;
  currentPrice: number | null;
};

// Credential shape varies per broker; stored encrypted as JSON
export type GrowwCredentials = { kind: "groww"; apiKey: string; apiSecret: string };
export type ZerodhaCredentials = {
  kind: "zerodha";
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  publicToken?: string;
  loginAt: string; // ISO; tokens expire daily ~6am IST
};
export type UpstoxCredentials = {
  kind: "upstox";
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
};
export type AngelOneCredentials = {
  kind: "angelone";
  apiKey: string;
  jwtToken: string;
  refreshToken: string;
  feedToken?: string;
  expiresAt?: string;
};

export type BrokerCredentials =
  | GrowwCredentials
  | ZerodhaCredentials
  | UpstoxCredentials
  | AngelOneCredentials;

export interface BrokerAdapter {
  id: BrokerId;
  displayName: string;
  // OAuth flow (Zerodha, Upstox, Angel One)
  buildAuthUrl?: (state: string, redirectUri: string) => string;
  exchangeCode?: (params: {
    code: string;
    redirectUri: string;
  }) => Promise<BrokerCredentials>;
  // Direct-key flow (Groww)
  validateKeys?: (input: { apiKey: string; apiSecret: string }) => Promise<BrokerCredentials>;

  fetchHoldings: (creds: BrokerCredentials) => Promise<BrokerHolding[]>;
}
