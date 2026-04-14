import { z } from "zod";
import { ASSET_TYPES } from "../constants/asset-types.js";

export const assetTypeSchema = z.enum(ASSET_TYPES);

export const assetSearchSchema = z.object({
  query: z.string().min(1).max(100),
  type: assetTypeSchema.optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const candleRequestSchema = z.object({
  symbol: z.string().min(1).max(20),
  interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d", "1w", "1M"]),
  from: z.number().int().optional(),
  to: z.number().int().optional(),
  limit: z.number().int().min(1).max(1000).default(300),
});
