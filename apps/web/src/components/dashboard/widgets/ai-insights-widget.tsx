"use client";
import { Sparkles, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { formatRelativeTime } from "@/lib/format";

interface Insight {
  id: string;
  type: "morning_briefing" | "impact" | "weekly_report";
  title: string;
  summary: string;
  bias: "bullish" | "bearish" | "neutral";
  generatedAt: string;
}

const SAMPLE: Insight[] = [
  {
    id: "1",
    type: "morning_briefing",
    title: "Morning briefing — global risk-on tone",
    summary:
      "Asian indices closed higher overnight on improved China stimulus rhetoric. Treasuries firm with the 10Y at 4.18%. Gold steady, dollar slightly softer. Watch CPI at 8:30 ET.",
    bias: "bullish",
    generatedAt: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
  },
  {
    id: "2",
    type: "impact",
    title: "Impact: NVDA Blackwell announcement",
    summary:
      "Likely positive for NVDA, AMD, TSM, ASML. Negative read-through for legacy datacenter chip incumbents. Sector ETF SOXX likely to gap.",
    bias: "bullish",
    generatedAt: new Date(Date.now() - 1000 * 60 * 56).toISOString(),
  },
  {
    id: "3",
    type: "weekly_report",
    title: "Weekly sector report — Energy underperforms",
    summary:
      "Energy was the weakest S&P sector, -3.2% on softer crude. Tech extended its lead. Defensives bid mid-week as breadth narrowed.",
    bias: "neutral",
    generatedAt: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
  },
];

const biasIcon = {
  bullish: <TrendingUp className="text-success h-3.5 w-3.5" />,
  bearish: <TrendingDown className="text-danger h-3.5 w-3.5" />,
  neutral: <Minus className="text-warning h-3.5 w-3.5" />,
};

export function AIInsightsWidget({ items = SAMPLE }: { items?: Insight[] } = {}) {
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li
          key={it.id}
          className="border-border bg-background/40 rounded-lg border p-3 transition-colors hover:border-[var(--color-border-hover)]"
        >
          <div className="flex items-start gap-2">
            <Sparkles className="text-accent mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-medium">{it.title}</div>
                {biasIcon[it.bias]}
              </div>
              <p className="text-muted mt-1 line-clamp-3 text-xs leading-relaxed">{it.summary}</p>
              <div className="text-muted mt-2 text-[10px] uppercase tracking-wider">
                {it.type.replace("_", " ")} · {formatRelativeTime(it.generatedAt)}
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
