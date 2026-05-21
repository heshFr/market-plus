export type Channel = "in_app" | "push" | "email" | "telegram";

export type NotificationType =
  | "classifier_alert"
  | "deep_insight"
  | "scheduled_reminder"
  | "premarket"
  | "eod"
  | "outcome_resolved"
  | "user_alert_asset_event"
  | "user_alert_price"
  | "insight"; // legacy alias used by evaluate-alerts; kept for back-compat

export type Severity = "low" | "medium" | "high" | "critical";

export interface NotificationPayload {
  userId: string;
  type: NotificationType;
  severity: Severity;
  title: string;
  body: string;
  url?: string;
  data?: Record<string, unknown>;
  channels: Channel[];
  ruleId?: string;
  cooldownKey?: string;
  /** When set, deliver.ts skips per-symbol cap + dedup checks (system-critical messages). */
  bypassAntiSpam?: boolean;
}

export interface DeliveryResult {
  channel: Channel;
  ok: boolean;
  error?: string;
  /** Reason this channel was skipped (quiet hours, capped, prefs, no contact). */
  skippedReason?:
    | "quiet_hours"
    | "daily_cap"
    | "asset_cap"
    | "dedup"
    | "muted"
    | "channel_disabled"
    | "no_contact"
    | "not_configured";
}
