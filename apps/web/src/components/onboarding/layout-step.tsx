"use client";

import { LayoutDashboard, TrendingUp, LineChart, Newspaper, Globe, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { LAYOUT_TEMPLATES } from "@marketpulse/shared";
import type { LayoutTemplate } from "@marketpulse/shared";

const TEMPLATE_META: Record<
  LayoutTemplate,
  { Icon: LucideIcon; tagline: string; tags: string[] }
> = {
  day_trader: {
    Icon: TrendingUp,
    tagline: "Speed and precision",
    tags: ["1-min charts", "Level 2", "Real-time alerts"],
  },
  swing_trader: {
    Icon: LineChart,
    tagline: "Balanced research workflow",
    tags: ["Daily charts", "AI signals", "Portfolio view"],
  },
  crypto_focus: {
    Icon: Globe,
    tagline: "24/7 digital asset coverage",
    tags: ["Heatmap", "Sentiment", "Crypto news"],
  },
  global_overview: {
    Icon: LayoutDashboard,
    tagline: "Bird's-eye view of world markets",
    tags: ["Macro heatmap", "Multi-region", "Sector analysis"],
  },
  news_junkie: {
    Icon: Newspaper,
    tagline: "News and narrative first",
    tags: ["Live feed", "AI analysis", "Breaking alerts"],
  },
};

interface LayoutStepProps {
  selected: LayoutTemplate | null;
  onChange: (template: LayoutTemplate) => void;
}

export function LayoutStep({ selected, onChange }: LayoutStepProps) {
  const entries = Object.entries(LAYOUT_TEMPLATES) as [
    LayoutTemplate,
    (typeof LAYOUT_TEMPLATES)[LayoutTemplate],
  ][];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Choose your layout</h2>
        <p className="mt-2 text-muted">Pick a starting template. Every widget can be moved or replaced later.</p>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {entries.map(([key, template]) => {
          const meta = TEMPLATE_META[key];
          const isSelected = selected === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              className={cn(
                "group flex items-start gap-4 rounded-xl border p-4 text-left transition-all duration-150",
                isSelected
                  ? "border-accent bg-accent-muted shadow-glow-accent"
                  : "border-border bg-card hover:border-border-hover hover:bg-card-hover",
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors",
                  isSelected ? "bg-accent text-white" : "bg-glass text-muted group-hover:text-foreground",
                )}
              >
                <meta.Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn("font-semibold", isSelected ? "text-accent" : "text-foreground")}>
                    {template.name}
                  </p>
                  <span className="text-xs text-muted">{meta.tagline}</span>
                </div>
                <p className="mt-0.5 text-sm text-muted">{template.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {meta.tags.map((tag) => (
                    <span
                      key={tag}
                      className={cn(
                        "rounded-md px-2 py-0.5 text-xs",
                        isSelected ? "bg-accent/20 text-accent" : "bg-glass text-muted",
                      )}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
