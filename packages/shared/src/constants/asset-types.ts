export const ASSET_TYPES = ["stock", "crypto", "forex", "commodity", "index"] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  stock: "Stocks",
  crypto: "Crypto",
  forex: "Forex",
  commodity: "Commodities",
  index: "Indices",
};

export const ASSET_TYPE_ICONS: Record<AssetType, string> = {
  stock: "TrendingUp",
  crypto: "Bitcoin",
  forex: "DollarSign",
  commodity: "Gem",
  index: "BarChart3",
};
