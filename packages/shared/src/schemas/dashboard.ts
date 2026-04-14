import { z } from "zod";

const widgetTypeSchema = z.enum([
  "watchlist", "news_feed", "price_chart", "ai_insights",
  "alerts", "portfolio_summary", "market_heatmap", "sentiment_gauge",
]);

const widgetConfigSchema = z.object({
  id: z.string(),
  type: widgetTypeSchema,
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(8),
  settings: z.record(z.unknown()),
});

export const saveDashboardLayoutSchema = z.object({
  name: z.string().min(1).max(100),
  widgets: z.array(widgetConfigSchema).min(1).max(20),
  isActive: z.boolean().default(true),
});

export const layoutTemplateSchema = z.enum([
  "day_trader", "swing_trader", "crypto_focus", "global_overview", "news_junkie",
]);
