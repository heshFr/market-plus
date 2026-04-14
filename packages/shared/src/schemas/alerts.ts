import { z } from "zod";

const conditionSchema = z.object({
  type: z.enum(["price_above", "price_below", "price_change_pct", "sentiment_shift", "volume_spike", "news_mentions", "market_status", "correlation_break"]),
  symbol: z.string().optional(),
  value: z.number().optional(),
  operator: z.enum(["gt", "lt", "gte", "lte", "eq"]).optional(),
  period: z.string().optional(),
  direction: z.enum(["bullish", "bearish"]).optional(),
  multiplier: z.number().optional(),
  count: z.number().int().optional(),
  marketCode: z.string().optional(),
  symbolA: z.string().optional(),
  symbolB: z.string().optional(),
  threshold: z.number().optional(),
});

const conditionGroupSchema = z.object({
  operator: z.enum(["AND", "OR"]),
  rules: z.array(conditionSchema).min(1).max(10),
});

export const channelSchema = z.enum(["in_app", "push", "email", "telegram", "discord"]);

export const createAlertRuleSchema = z.object({
  name: z.string().min(1).max(100),
  conditions: conditionGroupSchema,
  channels: z.array(channelSchema).min(1),
  cooldownMinutes: z.number().int().min(1).max(1440).default(30),
  expiresAt: z.string().datetime().nullable().default(null),
});

export const updateAlertRuleSchema = createAlertRuleSchema.partial().extend({
  isActive: z.boolean().optional(),
});
