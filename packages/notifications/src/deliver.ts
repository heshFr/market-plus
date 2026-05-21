import { db } from "@marketpulse/db";
import { getFlag } from "@marketpulse/db/queries/feature-flags";
import { sql } from "drizzle-orm";
import { sendWebPushToUser } from "./web-push.js";
import { sendEmail } from "./email.js";
import { sendTelegram } from "./telegram.js";
import { resolveChannels } from "./prefs.js";
import { parseQuietHours, isWithinQuietHours } from "./quiet-hours.js";
import { applyAntiSpam, recordPushDelivered } from "./anti-spam.js";
import type { NotificationPayload, DeliveryResult, NotificationType } from "./types.js";

interface UserContact {
  email: string | null;
  telegram_chat_id: string | null;
  notification_preferences: Record<string, unknown> | null;
}

async function loadUserContact(userId: string): Promise<UserContact> {
  const rows = (await db.execute(sql`
    SELECT u.email,
           up.notification_preferences->>'telegramChatId' AS telegram_chat_id,
           up.notification_preferences AS notification_preferences
    FROM users u
    LEFT JOIN user_preferences up ON up.user_id = u.id
    WHERE u.id = ${userId}
    LIMIT 1;
  `)) as unknown as Array<UserContact>;
  return rows[0] ?? { email: null, telegram_chat_id: null, notification_preferences: null };
}

export async function writeNotification(payload: NotificationPayload): Promise<{ id: string }> {
  const rows = (await db.execute(sql`
    INSERT INTO notifications (user_id, type, severity, title, body, data, channels)
    VALUES (
      ${payload.userId},
      ${payload.type},
      ${payload.severity},
      ${payload.title},
      ${payload.body},
      ${JSON.stringify(payload.data ?? {})}::jsonb,
      ${JSON.stringify(payload.channels)}::jsonb
    )
    RETURNING id;
  `)) as unknown as Array<{ id: string }>;
  return { id: rows[0]!.id };
}

const QUIET_EXEMPT: ReadonlySet<NotificationType> = new Set<NotificationType>([
  "classifier_alert",
]);

export async function deliverNotification(payload: NotificationPayload): Promise<DeliveryResult[]> {
  // 1. Write in-app row first (floor — never lost).
  await writeNotification(payload);

  // 1b. Spec §9C kill switch — when notifications_enabled = false, suppress every
  // outbound transport but keep in_app (already written above).
  const outboundEnabled = await getFlag("notifications_enabled", true);
  if (!outboundEnabled) {
    return [{ channel: "in_app", ok: true }];
  }

  // 2. Load contact + prefs once.
  const contact = await loadUserContact(payload.userId);
  const prefs = (contact.notification_preferences ?? null) as Parameters<typeof resolveChannels>[0]["prefs"];

  // 3. Compute channel set from prefs (in_app always included).
  const resolved = resolveChannels({
    type: payload.type,
    requested: payload.channels,
    prefs,
  });

  // 4. Apply quiet hours (in_app + email always allowed; push/telegram suppressed unless exempt).
  const window = parseQuietHours(prefs);
  const inQuiet = isWithinQuietHours(window, new Date());
  const quietExempt = QUIET_EXEMPT.has(payload.type);

  // 5. Apply anti-spam (push-only checks).
  const antiSpam = await applyAntiSpam(payload);

  const results: DeliveryResult[] = [{ channel: "in_app", ok: true }];
  for (const reason of resolved.skipped) {
    results.push({ channel: reason.channel, ok: false, skippedReason: reason.reason });
  }

  for (const ch of resolved.channels) {
    if (ch === "in_app") continue;
    if (inQuiet && !quietExempt && (ch === "push" || ch === "telegram")) {
      results.push({ channel: ch, ok: false, skippedReason: "quiet_hours" });
      continue;
    }
    if (ch === "push") {
      if (!antiSpam.allowPush) {
        results.push({ channel: "push", ok: false, skippedReason: antiSpam.skipReason });
        continue;
      }
      const r = await sendWebPushToUser(payload.userId, {
        title: payload.title,
        body: payload.body,
        data: { ...(payload.data ?? {}), url: payload.url ?? null },
      });
      const ok = r.delivered > 0;
      results.push({ channel: "push", ok, error: ok ? undefined : "no active subscriptions" });
      if (ok) await recordPushDelivered(payload);
    } else if (ch === "email") {
      if (!contact.email) {
        results.push({ channel: "email", ok: false, skippedReason: "no_contact" });
        continue;
      }
      const r = await sendEmail({
        to: contact.email,
        subject: payload.title,
        text: payload.body,
      });
      results.push({ channel: "email", ok: r.ok, error: r.error });
    } else if (ch === "telegram") {
      if (!contact.telegram_chat_id) {
        results.push({ channel: "telegram", ok: false, skippedReason: "no_contact" });
        continue;
      }
      const r = await sendTelegram(contact.telegram_chat_id, `<b>${payload.title}</b>\n${payload.body}`);
      results.push({ channel: "telegram", ok: r.ok, error: r.error });
    }
  }
  return results;
}
