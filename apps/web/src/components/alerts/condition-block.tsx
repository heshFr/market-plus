"use client";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ConditionType =
  | "price_above"
  | "price_below"
  | "pct_change_above"
  | "pct_change_below"
  | "sentiment_bullish"
  | "sentiment_bearish";

export interface Condition {
  id: string;
  type: ConditionType;
  value: string;
}

const CONDITION_LABELS: Record<ConditionType, string> = {
  price_above: "Price above",
  price_below: "Price below",
  pct_change_above: "24h change >",
  pct_change_below: "24h change <",
  sentiment_bullish: "AI sentiment crosses bullish",
  sentiment_bearish: "AI sentiment crosses bearish",
};

const CONDITION_OPTIONS = Object.entries(CONDITION_LABELS).map(([value, label]) => ({
  value: value as ConditionType,
  label,
}));

const SENTIMENT_CONDITIONS: ConditionType[] = ["sentiment_bullish", "sentiment_bearish"];

interface ConditionBlockProps {
  condition: Condition;
  index: number;
  groupOperator: "AND" | "OR";
  showOperator: boolean;
  onTypeChange: (id: string, type: ConditionType) => void;
  onValueChange: (id: string, value: string) => void;
  onRemove: (id: string) => void;
}

export function ConditionBlock({
  condition,
  index,
  groupOperator,
  showOperator,
  onTypeChange,
  onValueChange,
  onRemove,
}: ConditionBlockProps) {
  const isSentiment = SENTIMENT_CONDITIONS.includes(condition.type);

  return (
    <div className="space-y-2">
      {showOperator && index > 0 && (
        <div className="flex items-center gap-2">
          <div className="bg-border h-px flex-1" />
          <span className="bg-accent-muted text-accent rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            {groupOperator}
          </span>
          <div className="bg-border h-px flex-1" />
        </div>
      )}
      <div className="bg-card-hover border-border flex items-center gap-2 rounded-md border p-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <select
            value={condition.type}
            onChange={(e) => onTypeChange(condition.id, e.target.value as ConditionType)}
            className={cn(
              "bg-background border-border text-foreground rounded border px-2 py-1 text-xs focus:outline-none",
              isSentiment ? "flex-1" : "w-44 shrink-0",
            )}
          >
            {CONDITION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {!isSentiment && (
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={condition.value}
                onChange={(e) => onValueChange(condition.id, e.target.value)}
                placeholder="0.00"
                className="bg-background border-border text-foreground w-24 rounded border px-2 py-1 text-xs focus:outline-none"
              />
              <span className="text-muted text-xs">
                {condition.type.startsWith("pct_") ? "%" : "$"}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onRemove(condition.id)}
          className="text-muted hover:text-danger ml-1 shrink-0 rounded p-0.5 transition-colors"
          aria-label="Remove condition"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
