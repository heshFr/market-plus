import type { Channel, DeliveryResult, NotificationType } from "./types.js";

export interface NotificationPrefs {
  channels?: Partial<Record<Channel, boolean>>;
  typeChannels?: Partial<Record<string, Channel[]>>;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  telegramChatId?: string | null;
}

const TYPE_DEFAULTS: Record<NotificationType, Channel[]> = {
  classifier_alert: ["push"],
  deep_insight: ["push", "in_app"],
  scheduled_reminder: ["push"],
  premarket: ["push", "email"],
  eod: ["email"],
  outcome_resolved: ["in_app"],
  user_alert_asset_event: ["push", "in_app"],
  user_alert_price: ["push", "in_app"],
  insight: ["push", "in_app"],
};

export function defaultPrefsForType(type: NotificationType): Channel[] {
  return TYPE_DEFAULTS[type] ?? ["in_app"];
}

const ORDER: Channel[] = ["in_app", "push", "email", "telegram"];

export function resolveChannels(args: {
  type: NotificationType;
  requested: Channel[];
  prefs: NotificationPrefs | null | undefined;
}): { channels: Channel[]; skipped: Array<{ channel: Channel; reason: DeliveryResult["skippedReason"] }> } {
  const fromPrefs =
    (args.prefs?.typeChannels?.[args.type] as Channel[] | undefined) ?? defaultPrefsForType(args.type);
  const baseSet = new Set<Channel>(args.requested.length > 0 ? args.requested : fromPrefs);
  baseSet.add("in_app"); // floor

  const skipped: Array<{ channel: Channel; reason: DeliveryResult["skippedReason"] }> = [];
  const channels: Channel[] = [];
  for (const ch of ORDER) {
    if (!baseSet.has(ch)) continue;
    if (ch === "in_app") {
      channels.push(ch);
      continue;
    }
    const enabled = args.prefs?.channels?.[ch];
    if (enabled === false) {
      skipped.push({ channel: ch, reason: "channel_disabled" });
      continue;
    }
    channels.push(ch);
  }
  return { channels, skipped };
}
