import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";

export const userPreferences = pgTable("user_preferences", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique(),
  theme: text("theme").notNull().default("dark"),
  timezone: text("timezone").notNull().default("America/New_York"),
  defaultLayout: text("default_layout"),
  notificationPreferences: jsonb("notification_preferences").notNull().default({
    quietHoursStart: null,
    quietHoursEnd: null,
    channels: { in_app: true, push: true, email: true, telegram: false, discord: false },
    severityChannels: {
      critical: ["in_app", "push", "email"],
      high: ["in_app", "push"],
      medium: ["in_app"],
      low: ["in_app"],
    },
    telegramChatId: null,
    discordWebhookUrl: null,
  }),
  onboardingCompleted: timestamp("onboarding_completed", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
