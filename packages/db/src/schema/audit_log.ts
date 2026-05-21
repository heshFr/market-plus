import { pgTable, uuid, text, varchar, jsonb, timestamp, index } from "drizzle-orm/pg-core";

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  actor: varchar("actor", { length: 20 }).notNull(),
  action: varchar("action", { length: 40 }).notNull(),
  targetType: varchar("target_type", { length: 40 }),
  targetId: text("target_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("audit_log_user_idx").on(table.userId),
  index("audit_log_action_idx").on(table.action),
  index("audit_log_created_idx").on(table.createdAt),
]);
