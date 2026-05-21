import { pgTable, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";

export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  description: text("description"),
  /** Optional config payload — used by gradual rollouts, A/B keys etc. */
  config: jsonb("config").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by"), // user id or "system"
});

export type FeatureFlagRow = typeof featureFlags.$inferSelect;
