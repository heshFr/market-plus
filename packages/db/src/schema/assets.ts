import { pgTable, uuid, text, varchar, jsonb, timestamp, index } from "drizzle-orm/pg-core";

export const assets = pgTable("assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  symbol: varchar("symbol", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  exchange: varchar("exchange", { length: 20 }),
  sector: varchar("sector", { length: 100 }),
  country: varchar("country", { length: 100 }),
  logoUrl: text("logo_url"),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("assets_type_idx").on(table.type),
  index("assets_symbol_idx").on(table.symbol),
  index("assets_sector_idx").on(table.sector),
]);
