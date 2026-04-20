"use client";
import * as Switch from "@radix-ui/react-switch";
import { Mail, Bell, Send, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

export type Channel = "email" | "push" | "telegram" | "discord";

interface ChannelConfig {
  id: Channel;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const CHANNELS: ChannelConfig[] = [
  { id: "email", label: "Email", Icon: Mail },
  { id: "push", label: "Push", Icon: Bell },
  { id: "telegram", label: "Telegram", Icon: Send },
  { id: "discord", label: "Discord", Icon: MessageSquare },
];

interface ChannelSelectorProps {
  selected: Channel[];
  onChange: (channels: Channel[]) => void;
}

export function ChannelSelector({ selected, onChange }: ChannelSelectorProps) {
  function toggle(channel: Channel) {
    if (selected.includes(channel)) {
      onChange(selected.filter((c) => c !== channel));
    } else {
      onChange([...selected, channel]);
    }
  }

  return (
    <div className="space-y-2">
      {CHANNELS.map(({ id, label, Icon }) => {
        const enabled = selected.includes(id);
        return (
          <div key={id} className="flex items-center justify-between">
            <div className={cn("flex items-center gap-2", enabled ? "text-foreground" : "text-muted")}>
              <Icon className="h-3.5 w-3.5" />
              <span className="text-xs">{label}</span>
            </div>
            <Switch.Root
              checked={enabled}
              onCheckedChange={() => toggle(id)}
              className={cn(
                "relative h-4 w-7 cursor-pointer rounded-full transition-colors focus:outline-none",
                enabled ? "bg-accent" : "bg-card-hover border-border border",
              )}
            >
              <Switch.Thumb
                className={cn(
                  "block h-3 w-3 rounded-full bg-white shadow transition-transform",
                  enabled ? "translate-x-3.5" : "translate-x-0.5",
                )}
              />
            </Switch.Root>
          </div>
        );
      })}
    </div>
  );
}
