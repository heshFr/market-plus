"use client";
import { cn } from "@/lib/utils";

interface SentimentArcProps {
  score: number;
  size?: number;
  className?: string;
}

export function SentimentArc({ score, size = 120, className }: SentimentArcProps) {
  const normalized = (score + 1) / 2;
  const angle = -90 + normalized * 180;
  const radius = size / 2 - 10;
  const centerX = size / 2;
  const centerY = size / 2;

  const needleX = centerX + radius * 0.8 * Math.cos((angle * Math.PI) / 180);
  const needleY = centerY + radius * 0.8 * Math.sin((angle * Math.PI) / 180);

  const label = score > 0.3 ? "Bullish" : score < -0.3 ? "Bearish" : "Neutral";
  const color =
    score > 0.3
      ? "var(--color-success)"
      : score < -0.3
        ? "var(--color-danger)"
        : "var(--color-warning)";

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
        <path
          d={`M 10 ${centerY} A ${radius} ${radius} 0 0 1 ${size - 10} ${centerY}`}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d={`M 10 ${centerY} A ${radius} ${radius} 0 0 1 ${centerX - radius * 0.5} ${centerY - radius * 0.866}`}
          fill="none"
          stroke="var(--color-danger)"
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d={`M ${centerX + radius * 0.5} ${centerY - radius * 0.866} A ${radius} ${radius} 0 0 1 ${size - 10} ${centerY}`}
          fill="none"
          stroke="var(--color-success)"
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.6"
        />
        <line
          x1={centerX}
          y1={centerY}
          x2={needleX}
          y2={needleY}
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx={centerX} cy={centerY} r="4" fill={color} />
      </svg>
      <span className="mt-1 text-sm font-medium" style={{ color }}>
        {label}
      </span>
      <span className="text-muted text-xs">{score.toFixed(2)}</span>
    </div>
  );
}
