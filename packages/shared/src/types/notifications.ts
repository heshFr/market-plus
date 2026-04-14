import type { NotificationChannel } from "./alerts.js";

export type NotificationType = "alert_triggered" | "news_critical" | "ai_insight" | "price_milestone" | "system";
export type NotificationSeverity = "critical" | "high" | "medium" | "low";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  body: string;
  data: Record<string, unknown>;
  channels: NotificationChannel[];
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  channels: Record<NotificationChannel, boolean>;
  severityChannels: Record<NotificationSeverity, NotificationChannel[]>;
  telegramChatId: string | null;
  discordWebhookUrl: string | null;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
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
};
