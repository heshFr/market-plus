"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { registerWebPush, unregisterWebPush, type PushRegistrationStatus } from "@/lib/push";

export function PushPermissionButton() {
  const [status, setStatus] = useState<"idle" | "working" | "subscribed" | "denied" | "unsupported">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const subscribe = trpc.notifications.subscribePush.useMutation();
  const unsubscribe = trpc.notifications.unsubscribePush.useMutation();

  async function onEnable() {
    setStatus("working");
    setMessage(null);
    const result: PushRegistrationStatus = await registerWebPush();
    if (result.kind === "unsupported") {
      setStatus("unsupported");
      setMessage("This browser doesn't support push notifications. iOS Safari requires home-screen install.");
      return;
    }
    if (result.kind === "no-vapid") {
      setStatus("denied");
      setMessage("Push is not configured on this deployment.");
      return;
    }
    if (result.kind === "permission-denied") {
      setStatus("denied");
      setMessage("Permission denied. Re-enable from your browser site settings.");
      return;
    }
    await subscribe.mutateAsync({
      endpoint: result.endpoint,
      p256dhKey: result.p256dh,
      authKey: result.auth,
      userAgent: result.userAgent,
    });
    setStatus("subscribed");
    setMessage("Push notifications enabled.");
  }

  async function onDisable() {
    setStatus("working");
    const result = await unregisterWebPush();
    if (result) {
      await unsubscribe.mutateAsync({ endpoint: result.endpoint });
    }
    setStatus("idle");
    setMessage("Push disabled on this device.");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onEnable}
          disabled={status === "working"}
          className="rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90 disabled:opacity-50"
        >
          {status === "subscribed" ? "Re-enable push" : "Enable push"}
        </button>
        <button
          type="button"
          onClick={onDisable}
          disabled={status === "working"}
          className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
        >
          Disable
        </button>
      </div>
      {message ? <p className="text-[11px] text-[var(--color-text-tertiary)]">{message}</p> : null}
    </div>
  );
}
