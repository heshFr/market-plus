"use client";

import { Mail, Smartphone, Send, Bell, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type NotificationChannel = "email" | "push" | "telegram" | "in_app";

interface ChannelConfig {
  id: NotificationChannel;
  label: string;
  description: string;
  Icon: LucideIcon;
  badge?: string;
}

const CHANNELS: ChannelConfig[] = [
  {
    id: "in_app",
    label: "In-app notifications",
    description: "Alerts and signals inside MarketPulse",
    Icon: Bell,
    badge: "Recommended",
  },
  {
    id: "email",
    label: "Email",
    description: "Daily digest and critical alerts to your inbox",
    Icon: Mail,
  },
  {
    id: "push",
    label: "Push notifications",
    description: "Browser or mobile push for time-sensitive events",
    Icon: Smartphone,
  },
  {
    id: "telegram",
    label: "Telegram",
    description: "Instant alerts via Telegram bot — connect after setup",
    Icon: Send,
  },
];

export type NotificationPrefs = Record<NotificationChannel, boolean>;

interface NotificationStepProps {
  selected: NotificationPrefs;
  onChange: (prefs: NotificationPrefs) => void;
}

export function NotificationStep({ selected, onChange }: NotificationStepProps) {
  function toggle(channel: NotificationChannel) {
    onChange({ ...selected, [channel]: !selected[channel] });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Stay in the loop</h2>
        <p className="mt-2 text-muted">Choose how you want to receive alerts and market signals.</p>
      </div>
      <div className="space-y-3">
        {CHANNELS.map(({ id, label, description, Icon, badge }) => {
          const isEnabled = selected[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              className={cn(
                "flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-all duration-150",
                isEnabled
                  ? "border-accent bg-accent-muted"
                  : "border-border bg-card hover:border-border-hover hover:bg-card-hover",
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors",
                  isEnabled ? "bg-accent text-white" : "bg-glass text-muted",
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className={cn("font-medium", isEnabled ? "text-accent" : "text-foreground")}>{label}</p>
                  {badge && (
                    <span className="rounded-full bg-success-muted px-2 py-0.5 text-xs font-medium text-success">
                      {badge}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-muted">{description}</p>
              </div>
              <div
                className={cn(
                  "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200",
                  isEnabled ? "bg-accent" : "bg-glass-border",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
                    isEnabled ? "translate-x-4" : "translate-x-0",
                  )}
                />
              </div>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted">
        Notification settings can be changed at any time in{" "}
        <span className="text-foreground">Settings &rarr; Notifications</span>.
      </p>
    </div>
  );
}
