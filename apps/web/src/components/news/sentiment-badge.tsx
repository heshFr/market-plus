import { cn } from "@/lib/utils";
import type { SentimentLabel } from "@marketpulse/shared";

interface SentimentBadgeProps {
  sentiment: SentimentLabel;
  score?: number;
  size?: "sm" | "md";
}

const sentimentConfig: Record<SentimentLabel, { label: string; bg: string; text: string }> = {
  bullish: { label: "Bullish", bg: "bg-success-muted", text: "text-success" },
  bearish: { label: "Bearish", bg: "bg-danger-muted", text: "text-danger" },
  neutral: { label: "Neutral", bg: "bg-warning-muted", text: "text-warning" },
};

export function SentimentBadge({ sentiment, score, size = "sm" }: SentimentBadgeProps) {
  const config = sentimentConfig[sentiment];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-medium",
        config.bg,
        config.text,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
    >
      {config.label}
      {score !== undefined && <span className="opacity-70">({score.toFixed(2)})</span>}
    </span>
  );
}
