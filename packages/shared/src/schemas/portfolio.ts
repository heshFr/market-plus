import { z } from "zod";

export const createPortfolioSchema = z.object({
  name: z.string().min(1).max(100),
});

export const addHoldingSchema = z.object({
  symbol: z.string().min(1).max(20),
  quantity: z.number().positive(),
  avgBuyPrice: z.number().positive(),
});

export const updateHoldingSchema = z.object({
  quantity: z.number().positive().optional(),
  avgBuyPrice: z.number().positive().optional(),
});
