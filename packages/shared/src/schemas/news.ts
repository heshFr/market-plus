import { z } from "zod";

export const newsFilterSchema = z.object({
  symbols: z.array(z.string()).optional(),
  sentiment: z.enum(["bearish", "neutral", "bullish"]).optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).optional(),
  source: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
});
