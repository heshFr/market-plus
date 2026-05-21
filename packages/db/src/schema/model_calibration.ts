import { pgTable, uuid, text, varchar, integer, real, timestamp, index } from "drizzle-orm/pg-core";

export const modelCalibration = pgTable("model_calibration", {
  id: uuid("id").primaryKey().defaultRandom(),
  bucketKey: text("bucket_key").notNull().unique(),
  category: varchar("category", { length: 40 }).notNull(),
  assetClass: varchar("asset_class", { length: 20 }).notNull(),
  horizon: varchar("horizon", { length: 12 }).notNull(),
  model: varchar("model", { length: 40 }).notNull(),
  nPredictions: integer("n_predictions").notNull().default(0),
  nResolved: integer("n_resolved").notNull().default(0),
  nHits: integer("n_hits").notNull().default(0),
  hitRate: real("hit_rate").notNull().default(0),
  brierScore: real("brier_score"),
  confidenceCorrection: real("confidence_correction").notNull().default(1),
  windowDays: integer("window_days").notNull().default(90),
  lastUpdated: timestamp("last_updated", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("model_calibration_category_idx").on(table.category),
  index("model_calibration_horizon_idx").on(table.horizon),
]);
