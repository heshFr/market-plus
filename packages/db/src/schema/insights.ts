import { pgTable, uuid, text, varchar, real, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { events } from "./events";

export const insights = pgTable("insights", {
  id: uuid("id").primaryKey().defaultRandom(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  triggeringEventId: uuid("triggering_event_id").references(() => events.id, { onDelete: "set null" }),

  direction: varchar("direction", { length: 10 }),
  timeHorizon: varchar("time_horizon", { length: 12 }),

  confidenceLevel: varchar("confidence_level", { length: 8 }),
  confidenceScore: real("confidence_score"),

  rawConfidence: real("raw_confidence"),
  calibratedConfidence: real("calibrated_confidence"),
  calibrationBucketKey: text("calibration_bucket_key"),
  assetClass: varchar("asset_class", { length: 20 }),

  explanationBeginner: text("explanation_beginner"),
  explanationExpert: text("explanation_expert"),
  invalidationConditions: text("invalidation_conditions"),
  historicalPrecedent: text("historical_precedent"),

  modelUsed: varchar("model_used", { length: 50 }),
  rawResponse: jsonb("raw_response"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (table) => [
  index("insights_symbol_idx").on(table.symbol),
  index("insights_event_idx").on(table.triggeringEventId),
  index("insights_created_idx").on(table.createdAt),
  index("insights_direction_idx").on(table.direction),
  index("insights_confidence_idx").on(table.confidenceLevel),
  index("insights_calibrated_conf_idx").on(table.calibratedConfidence),
  index("insights_calibration_bucket_idx").on(table.calibrationBucketKey),
  index("insights_asset_class_idx").on(table.assetClass),
]);
