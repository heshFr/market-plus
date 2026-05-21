"use client";

import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

interface ChannelsState {
  in_app: boolean;
  push: boolean;
  email: boolean;
  telegram: boolean;
}

interface PrefsState {
  channels: ChannelsState;
  quietHoursStart: string;
  quietHoursEnd: string;
  telegramChatId: string;
}

const DEFAULT_STATE: PrefsState = {
  channels: { in_app: true, push: true, email: true, telegram: false },
  quietHoursStart: "",
  quietHoursEnd: "",
  telegramChatId: "",
};

const CHANNEL_LABELS: Array<{ id: keyof ChannelsState; label: string; caption: string }> = [
  { id: "in_app", label: "In-app", caption: "Always on. The notification bell, always." },
  { id: "push", label: "Push", caption: "Per-device. Enable below first." },
  { id: "email", label: "Email", caption: "Pre-market and end-of-day digests." },
  { id: "telegram", label: "Telegram", caption: "Requires bot link below." },
];

export function NotificationPrefsForm() {
  const preferences = trpc.user.getPreferences.useQuery();
  const utils = trpc.useUtils();
  const update = trpc.user.updatePreferences.useMutation({
    onSuccess: () => utils.user.getPreferences.invalidate(),
  });

  const [state, setState] = useState<PrefsState>(DEFAULT_STATE);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    const raw = (preferences.data?.notificationPreferences ?? null) as Record<string, unknown> | null;
    if (!raw) return;
    const channels = (raw.channels ?? {}) as Partial<ChannelsState>;
    setState({
      channels: {
        in_app: channels.in_app ?? true,
        push: channels.push ?? true,
        email: channels.email ?? true,
        telegram: channels.telegram ?? false,
      },
      quietHoursStart: typeof raw.quietHoursStart === "string" ? raw.quietHoursStart : "",
      quietHoursEnd: typeof raw.quietHoursEnd === "string" ? raw.quietHoursEnd : "",
      telegramChatId: typeof raw.telegramChatId === "string" ? raw.telegramChatId : "",
    });
  }, [preferences.data?.notificationPreferences]);

  async function save(next: PrefsState) {
    setState(next);
    await update.mutateAsync({
      notificationPreferences: {
        channels: next.channels,
        quietHoursStart: next.quietHoursStart || null,
        quietHoursEnd: next.quietHoursEnd || null,
        telegramChatId: next.telegramChatId || null,
      },
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  }

  function toggleChannel(id: keyof ChannelsState) {
    if (id === "in_app") return; // floor
    save({ ...state, channels: { ...state.channels, [id]: !state.channels[id] } });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {CHANNEL_LABELS.map((ch) => {
          const enabled = state.channels[ch.id];
          const locked = ch.id === "in_app";
          return (
            <button
              key={ch.id}
              type="button"
              disabled={locked}
              onClick={() => toggleChannel(ch.id)}
              className={`flex w-full items-start justify-between gap-4 rounded-lg border p-4 text-left transition-colors ${
                enabled
                  ? "border-[var(--color-text-primary)] bg-[var(--color-raised)]"
                  : "border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
              } ${locked ? "cursor-not-allowed opacity-80" : "hover:border-[var(--color-border-strong)]"}`}
            >
              <div>
                <p className="font-display text-sm text-[var(--color-text-primary)]">{ch.label}</p>
                <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">{ch.caption}</p>
              </div>
              <span
                className={`mt-1 rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ${
                  enabled
                    ? "bg-[var(--color-up)] text-[var(--color-canvas)]"
                    : "bg-[var(--color-border-subtle)] text-[var(--color-text-tertiary)]"
                }`}
              >
                {enabled ? "On" : "Off"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
        <p className="font-display text-sm text-[var(--color-text-primary)]">Quiet hours (IST)</p>
        <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">
          Suppresses push and Telegram during this window. In-app and email still go through.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">
            Start
            <input
              type="time"
              value={state.quietHoursStart}
              onChange={(e) => setState((s) => ({ ...s, quietHoursStart: e.target.value }))}
              onBlur={() => save(state)}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--color-text-secondary)]">
            End
            <input
              type="time"
              value={state.quietHoursEnd}
              onChange={(e) => setState((s) => ({ ...s, quietHoursEnd: e.target.value }))}
              onBlur={() => save(state)}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)]"
            />
          </label>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
        <p className="font-display text-sm text-[var(--color-text-primary)]">Telegram chat ID</p>
        <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">
          DM the bot <code>/start</code> and paste the chat ID it returns. Leave blank to disable.
        </p>
        <input
          type="text"
          value={state.telegramChatId}
          onChange={(e) => setState((s) => ({ ...s, telegramChatId: e.target.value }))}
          onBlur={() => save(state)}
          placeholder="e.g. 123456789"
          className="mt-3 w-full rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2 py-1 font-mono-numbers text-sm text-[var(--color-text-primary)]"
        />
      </div>

      {savedFlash ? (
        <p className="text-[10px] uppercase tracking-wider text-[var(--color-up)]">Saved</p>
      ) : null}
    </div>
  );
}
