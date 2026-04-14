export type WidgetType =
  | "watchlist"
  | "news_feed"
  | "price_chart"
  | "ai_insights"
  | "alerts"
  | "portfolio_summary"
  | "market_heatmap"
  | "sentiment_gauge";

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  settings: Record<string, unknown>;
}

export interface DashboardLayout {
  id: string;
  userId: string;
  name: string;
  widgets: WidgetConfig[];
  isActive: boolean;
  createdAt: string;
}

export type LayoutTemplate = "day_trader" | "swing_trader" | "crypto_focus" | "global_overview" | "news_junkie";

export const LAYOUT_TEMPLATES: Record<LayoutTemplate, { name: string; description: string; widgets: Omit<WidgetConfig, "id">[] }> = {
  day_trader: {
    name: "Day Trader",
    description: "Fast-paced layout with large chart, level 2 data, and real-time alerts",
    widgets: [
      { type: "price_chart", x: 0, y: 0, w: 8, h: 4, settings: { interval: "1m", showVolume: true } },
      { type: "watchlist", x: 8, y: 0, w: 4, h: 4, settings: { compact: true } },
      { type: "alerts", x: 0, y: 4, w: 4, h: 3, settings: {} },
      { type: "news_feed", x: 4, y: 4, w: 4, h: 3, settings: { compact: true } },
      { type: "sentiment_gauge", x: 8, y: 4, w: 4, h: 3, settings: {} },
    ],
  },
  swing_trader: {
    name: "Swing Trader",
    description: "Balanced view with chart, AI insights, and portfolio overview",
    widgets: [
      { type: "price_chart", x: 0, y: 0, w: 6, h: 4, settings: { interval: "1d", showVolume: true } },
      { type: "ai_insights", x: 6, y: 0, w: 6, h: 4, settings: {} },
      { type: "watchlist", x: 0, y: 4, w: 4, h: 3, settings: {} },
      { type: "portfolio_summary", x: 4, y: 4, w: 4, h: 3, settings: {} },
      { type: "news_feed", x: 8, y: 4, w: 4, h: 3, settings: {} },
    ],
  },
  crypto_focus: {
    name: "Crypto Focus",
    description: "Crypto-centric with 24/7 market view and sentiment tracking",
    widgets: [
      { type: "market_heatmap", x: 0, y: 0, w: 8, h: 4, settings: { assetType: "crypto" } },
      { type: "watchlist", x: 8, y: 0, w: 4, h: 4, settings: { filter: "crypto" } },
      { type: "price_chart", x: 0, y: 4, w: 6, h: 3, settings: { symbol: "BTC-USD", interval: "1h" } },
      { type: "sentiment_gauge", x: 6, y: 4, w: 3, h: 3, settings: { scope: "crypto" } },
      { type: "news_feed", x: 9, y: 4, w: 3, h: 3, settings: { filter: "crypto" } },
    ],
  },
  global_overview: {
    name: "Global Overview",
    description: "Bird's eye view of world markets with heatmap and sector analysis",
    widgets: [
      { type: "market_heatmap", x: 0, y: 0, w: 12, h: 4, settings: { assetType: "stock" } },
      { type: "watchlist", x: 0, y: 4, w: 4, h: 3, settings: {} },
      { type: "news_feed", x: 4, y: 4, w: 4, h: 3, settings: {} },
      { type: "ai_insights", x: 8, y: 4, w: 4, h: 3, settings: {} },
    ],
  },
  news_junkie: {
    name: "News Junkie",
    description: "News-first layout with AI analysis front and center",
    widgets: [
      { type: "news_feed", x: 0, y: 0, w: 8, h: 4, settings: { expanded: true } },
      { type: "sentiment_gauge", x: 8, y: 0, w: 4, h: 2, settings: {} },
      { type: "watchlist", x: 8, y: 2, w: 4, h: 2, settings: { compact: true } },
      { type: "ai_insights", x: 0, y: 4, w: 6, h: 3, settings: {} },
      { type: "alerts", x: 6, y: 4, w: 6, h: 3, settings: {} },
    ],
  },
};
