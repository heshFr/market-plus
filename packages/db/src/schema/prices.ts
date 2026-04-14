import { pgTable, uuid, varchar, real, bigint, timestamp, index } from "drizzle-orm/pg-core";

export const assetPrices = pgTable("asset_prices", {
  id: uuid("id").primaryKey().defaultRandom(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  price: real("price").notNull(),
  open: real("open"),
  high: real("high"),
  low: real("low"),
  close: real("close"),
  volume: bigint("volume", { mode: "number" }),
  changePct: real("change_pct"),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
}, (table) => [
  index("prices_symbol_ts_idx").on(table.symbol, table.timestamp),
  index("prices_ts_idx").on(table.timestamp),
]);

export const assetCandles = pgTable("asset_candles", {
  id: uuid("id").primaryKey().defaultRandom(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  interval: varchar("interval", { length: 5 }).notNull(),
  open: real("open").notNull(),
  high: real("high").notNull(),
  low: real("low").notNull(),
  close: real("close").notNull(),
  volume: bigint("volume", { mode: "number" }).notNull().default(0),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
}, (table) => [
  index("candles_symbol_interval_ts_idx").on(table.symbol, table.interval, table.timestamp),
]);
