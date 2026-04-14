import { pgTable, uuid, text, integer, boolean, timestamp, jsonb, index } from "drizzle-orm/pg-core";

export const alertRules = pgTable("alert_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  name: text("name").notNull(),
  conditions: jsonb("conditions").notNull(),
  channels: jsonb("channels").notNull(),
  cooldownMinutes: integer("cooldown_minutes").notNull().default(30),
  isActive: boolean("is_active").notNull().default(true),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("alerts_user_idx").on(table.userId),
  index("alerts_active_idx").on(table.isActive),
]);

export const alertHistory = pgTable("alert_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  ruleId: uuid("rule_id").notNull().references(() => alertRules.id, { onDelete: "cascade" }),
  triggeredAt: timestamp("triggered_at", { withTimezone: true }).notNull().defaultNow(),
  triggerData: jsonb("trigger_data").notNull(),
  notificationStatus: jsonb("notification_status").notNull(),
}, (table) => [
  index("alert_history_rule_idx").on(table.ruleId),
  index("alert_history_ts_idx").on(table.triggeredAt),
]);
