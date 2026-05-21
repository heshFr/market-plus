import { pgTable, uuid, text, varchar, real, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { events } from "./events";

export const eventClassifications = pgTable("event_classifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().unique().references(() => events.id, { onDelete: "cascade" }),
  isMarketMoving: boolean("is_market_moving").notNull(),
  classifierConfidence: real("classifier_confidence"),
  impliedAssets: text("implied_assets").array().notNull().default([] as unknown as string[]),
  impliedAssetClass: varchar("implied_asset_class", { length: 20 }),
  urgency: varchar("urgency", { length: 10 }).notNull(),
  classifierModel: varchar("classifier_model", { length: 40 }).notNull(),
  latencyMs: integer("latency_ms"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("event_classifications_urgency_idx").on(table.urgency),
  index("event_classifications_market_moving_idx").on(table.isMarketMoving),
  index("event_classifications_created_idx").on(table.createdAt),
]);
