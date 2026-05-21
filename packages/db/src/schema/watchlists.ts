import { pgTable, uuid, text, varchar, integer, boolean, timestamp, numeric, index } from "drizzle-orm/pg-core";

export const watchlists = pgTable("watchlists", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("watchlists_user_idx").on(table.userId),
]);

export const watchlistItems = pgTable("watchlist_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  watchlistId: uuid("watchlist_id").notNull().references(() => watchlists.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  assetType: varchar("asset_type", { length: 20 }).notNull(),
  alertThresholdPct: numeric("alert_threshold_pct", { precision: 5, scale: 2 }),
  sortOrder: integer("sort_order").notNull().default(0),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("watchlist_items_wl_idx").on(table.watchlistId),
  index("watchlist_items_symbol_idx").on(table.symbol),
]);
