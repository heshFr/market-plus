"use client";
import { cn } from "@/lib/utils";

interface PulseIndicatorProps {
  active?: boolean;
  color?: "green" | "red" | "blue" | "yellow";
  size?: "sm" | "md";
}

export function PulseIndicator({ active = true, color = "green", size = "sm" }: PulseIndicatorProps) {
  const colors = {
    green: "bg-success",
    red: "bg-danger",
    blue: "bg-accent",
    yellow: "bg-warning",
  };
  const sizes = { sm: "h-2 w-2", md: "h-3 w-3" };

  return (
    <span className="relative inline-flex">
      {active && (
        <span
          className={cn(
            "pulse-live absolute inline-flex h-full w-full rounded-full opacity-75",
            colors[color],
          )}
        />
      )}
      <span className={cn("relative inline-flex rounded-full", sizes[size], colors[color])} />
    </span>
  );
}
