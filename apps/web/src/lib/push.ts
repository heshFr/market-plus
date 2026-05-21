"use client";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const sanitized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(sanitized);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type PushRegistrationStatus =
  | { kind: "unsupported" }
  | { kind: "permission-denied" }
  | { kind: "no-vapid" }
  | { kind: "subscribed"; endpoint: string; p256dh: string; auth: string; userAgent: string };

export async function registerWebPush(): Promise<PushRegistrationStatus> {
  if (typeof window === "undefined") return { kind: "unsupported" };
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return { kind: "unsupported" };

  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapid) return { kind: "no-vapid" };

  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { kind: "permission-denied" };

  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid),
    }));

  const json = sub.toJSON();
  const keys = (json.keys ?? {}) as { p256dh?: string; auth?: string };
  return {
    kind: "subscribed",
    endpoint: sub.endpoint,
    p256dh: keys.p256dh ?? "",
    auth: keys.auth ?? "",
    userAgent: navigator.userAgent,
  };
}

export async function unregisterWebPush(): Promise<{ endpoint: string } | null> {
  if (typeof window === "undefined") return null;
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return { endpoint };
}
