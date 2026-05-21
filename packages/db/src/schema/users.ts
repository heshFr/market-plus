import { pgTable, uuid, text, varchar, timestamp, jsonb } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey(), // mirrors auth.users.id
  email: text("email"),
  displayName: text("display_name"),
  uiMode: varchar("ui_mode", { length: 8 }).notNull().default("learn"),
  experienceLevel: varchar("experience_level", { length: 16 }).notNull().default("beginner"),
  regionFocus: text("region_focus").array().notNull().default(["global"] as unknown as string[]),
  country: varchar("country", { length: 4 }),
  preferredCurrency: varchar("preferred_currency", { length: 8 }).notNull().default("USD"),
  preferredBroker: varchar("preferred_broker", { length: 20 }),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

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
