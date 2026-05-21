import { pgTable, uuid, integer, jsonb, numeric, timestamp, index } from "drizzle-orm/pg-core";
import { insights } from "./insights";

export const predictionChains = pgTable("prediction_chains", {
  id: uuid("id").primaryKey().defaultRandom(),
  insightId: uuid("insight_id").notNull().unique().references(() => insights.id, { onDelete: "cascade" }),
  stages: jsonb("stages").notNull(),
  retrievedPrecedents: uuid("retrieved_precedents").array().notNull().default([] as unknown as string[]),
  macroSnapshot: jsonb("macro_snapshot"),
  totalLatencyMs: integer("total_latency_ms"),
  totalCostUsd: numeric("total_cost_usd", { precision: 8, scale: 5 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("prediction_chains_created_idx").on(table.createdAt),
]);
