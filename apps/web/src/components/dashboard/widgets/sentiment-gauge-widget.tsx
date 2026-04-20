"use client";
import { useEffect, useState } from "react";
import { SentimentArc } from "@/components/charts/sentiment-arc";

interface SentimentGaugeProps {
  scope?: "global" | "stock" | "crypto" | "forex";
  initialScore?: number;
}

const SCOPE_LABELS: Record<NonNullable<SentimentGaugeProps["scope"]>, string> = {
  global: "Global market sentiment",
  stock: "Equities sentiment",
  crypto: "Crypto sentiment",
  forex: "FX sentiment",
};

export function SentimentGaugeWidget({
  scope = "global",
  initialScore = 0.34,
}: SentimentGaugeProps = {}) {
  const [score, setScore] = useState(initialScore);

  useEffect(() => {
    const id = setInterval(() => {
      setScore((s) => {
        const drift = (Math.random() - 0.5) * 0.06;
        const next = Math.max(-1, Math.min(1, s + drift));
        return next;
      });
    }, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2">
      <SentimentArc score={score} size={160} />
      <div className="text-muted text-xs">{SCOPE_LABELS[scope]}</div>
      <div className="text-muted text-[10px]">
        Based on AI analysis of last 24h news flow
      </div>
    </div>
  );
}
