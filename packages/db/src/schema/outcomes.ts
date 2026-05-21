import { sql } from "drizzle-orm";
import { pgTable, uuid, varchar, numeric, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { insights } from "./insights";

export const outcomes = pgTable("outcomes", {
  id: uuid("id").primaryKey().defaultRandom(),
  insightId: uuid("insight_id").notNull().unique().references(() => insights.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  predictedDirection: varchar("predicted_direction", { length: 10 }).notNull(),
  predictedHorizon: varchar("predicted_horizon", { length: 12 }).notNull(),
  horizonEndsAt: timestamp("horizon_ends_at", { withTimezone: true }).notNull(),
  priceAtPrediction: numeric("price_at_prediction", { precision: 18, scale: 6 }).notNull(),
  priceAtHorizon: numeric("price_at_horizon", { precision: 18, scale: 6 }),
  realizedDirection: varchar("realized_direction", { length: 10 }),
  hit: boolean("hit"),
  returnPct: numeric("return_pct", { precision: 8, scale: 4 }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolutionSource: varchar("resolution_source", { length: 20 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("outcomes_symbol_idx").on(table.symbol),
  index("outcomes_resolved_at_idx").on(table.resolvedAt),
  index("outcomes_pending_horizon_idx").on(table.horizonEndsAt).where(sql`resolved_at IS NULL`),
  index("outcomes_hit_idx").on(table.hit),
]);
