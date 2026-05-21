import { pgTable, uuid, text, varchar, jsonb, timestamp, index, unique, integer, boolean } from "drizzle-orm/pg-core";

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  source: varchar("source", { length: 32 }).notNull(),
  sourceId: text("source_id"),
  title: text("title").notNull(),
  summary: text("summary"),
  url: text("url"),
  regions: text("regions").array().notNull().default([] as unknown as string[]),
  categories: text("categories").array().notNull().default([] as unknown as string[]),
  severity: varchar("severity", { length: 10 }),
  rawPayload: jsonb("raw_payload"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  classifiedAt: timestamp("classified_at", { withTimezone: true }),
  deepAnalyzedAt: timestamp("deep_analyzed_at", { withTimezone: true }),
  ingestionLagMs: integer("ingestion_lag_ms"),
  isScheduled: boolean("is_scheduled").notNull().default(false),
  parentEventId: uuid("parent_event_id"),
}, (table) => [
  unique("events_source_source_id_unq").on(table.source, table.sourceId),
  index("events_detected_at_idx").on(table.detectedAt),
  index("events_occurred_at_idx").on(table.occurredAt),
  index("events_source_idx").on(table.source),
  index("events_severity_idx").on(table.severity),
  index("events_is_scheduled_idx").on(table.isScheduled),
  index("events_parent_idx").on(table.parentEventId),
]);

export const eventAssets = pgTable("event_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 20 }).notNull(),
}, (table) => [
  index("event_assets_event_idx").on(table.eventId),
  index("event_assets_symbol_idx").on(table.symbol),
]);
