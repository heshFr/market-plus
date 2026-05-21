import { pgTable, uuid, text, varchar, timestamp, customType, index, unique, real } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const brokerConnections = pgTable("broker_connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  broker: varchar("broker", { length: 16 }).notNull(),
  encryptedCredentials: bytea("encrypted_credentials").notNull(),
  connectionStatus: varchar("connection_status", { length: 16 }).notNull().default("active"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("broker_connections_user_broker_unq").on(table.userId, table.broker),
  index("broker_connections_user_idx").on(table.userId),
]);

export const brokerHoldingsCache = pgTable("broker_holdings_cache", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  broker: varchar("broker", { length: 16 }).notNull(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  quantity: real("quantity").notNull(),
  avgPrice: real("avg_price"),
  currentPrice: real("current_price"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("broker_holdings_user_idx").on(table.userId),
  index("broker_holdings_symbol_idx").on(table.symbol),
]);
