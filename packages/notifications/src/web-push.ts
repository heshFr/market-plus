import webpush from "web-push";
import { db } from "@marketpulse/db";
import { sql } from "drizzle-orm";

let configured = false;

function ensureConfigured(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:notifications@marketpulse.app";
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
  return true;
}

export async function sendWebPush(
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: { title: string; body: string; data?: Record<string, unknown> },
): Promise<{ ok: boolean; error?: string }> {
  if (!ensureConfigured()) return { ok: false, error: "VAPID not configured" };
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function sendWebPushToUser(
  userId: string,
  payload: { title: string; body: string; data?: Record<string, unknown> },
): Promise<{ delivered: number; failed: number }> {
  if (!ensureConfigured()) return { delivered: 0, failed: 0 };
  const rows = (await db.execute(sql`
    SELECT endpoint, p256dh_key, auth_key FROM push_subscriptions WHERE user_id = ${userId};
  `)) as unknown as Array<{ endpoint: string; p256dh_key: string; auth_key: string }>;
  let delivered = 0;
  let failed = 0;
  for (const r of rows) {
    const res = await sendWebPush(
      { endpoint: r.endpoint, keys: { p256dh: r.p256dh_key, auth: r.auth_key } },
      payload,
    );
    if (res.ok) delivered++;
    else {
      failed++;
      // 410 Gone → drop the subscription
      if (res.error?.includes("410")) {
        await db.execute(sql`DELETE FROM push_subscriptions WHERE endpoint = ${r.endpoint};`);
      }
    }
  }
  return { delivered, failed };
}
