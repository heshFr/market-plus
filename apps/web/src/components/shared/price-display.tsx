"use client";
import { useRealtimePrice } from "@/hooks/use-realtime-price";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useRef, useEffect, useState } from "react";

interface PriceDisplayProps {
  symbol: string;
  showChange?: boolean;
  showPercent?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PriceDisplay({
  symbol,
  showChange = true,
  showPercent = true,
  size = "md",
  className,
}: PriceDisplayProps) {
  const { tick } = useRealtimePrice(symbol);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prevPrice = useRef(tick?.price);

  useEffect(() => {
    if (tick && prevPrice.current !== undefined && tick.price !== prevPrice.current) {
      setFlash(tick.price > prevPrice.current ? "up" : "down");
      const timer = setTimeout(() => setFlash(null), 600);
      prevPrice.current = tick.price;
      return () => clearTimeout(timer);
    }
    prevPrice.current = tick?.price;
  }, [tick?.price, tick]);

  if (!tick) {
    return <span className={cn("skeleton inline-block h-5 w-20 rounded", className)} />;
  }

  const sizes = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-2xl font-semibold",
  };

  return (
    <span
      className={cn(
        "font-mono-numbers inline-flex items-center gap-2 transition-colors",
        sizes[size],
        flash === "up" && "price-up",
        flash === "down" && "price-down",
        className,
      )}
    >
      <span className="text-foreground">${formatPrice(tick.price, tick.price < 1 ? 6 : 2)}</span>
      {showChange && (
        <span className={cn("text-sm", priceChangeColor(tick.changePct))}>
          {showPercent && formatPercent(tick.changePct)}
        </span>
      )}
    </span>
  );
}
