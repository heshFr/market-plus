"use client";
import { TrendingUp, TrendingDown, Wallet, BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import { AnimatedCounter } from "@/components/shared/animated-counter";

interface SummaryCardProps {
  label: string;
  value: number;
  subValue?: string;
  format?: (n: number) => string;
  icon: React.ReactNode;
  iconBg: string;
  positive?: boolean;
  showSign?: boolean;
}

function SummaryCard({ label, value, subValue, format, icon, iconBg, positive, showSign }: SummaryCardProps) {
  const displayPositive = positive ?? value >= 0;
  const colorClass = showSign ? priceChangeColor(value) : "text-foreground";

  return (
    <div className="bg-card border-border flex items-start gap-3 rounded-lg border p-4">
      <div className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md", iconBg)}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-muted text-xs">{label}</p>
        <p className={cn("font-mono-numbers mt-0.5 text-lg font-semibold tracking-tight", colorClass)}>
          {showSign && value > 0 && "+"}
          {showSign && value < 0 && "-"}
          $
          <AnimatedCounter
            value={Math.abs(value)}
            format={format ?? ((n) => formatPrice(n))}
          />
        </p>
        {subValue && (
          <p className={cn("font-mono-numbers mt-0.5 flex items-center gap-1 text-xs", colorClass)}>
            {displayPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {subValue}
          </p>
        )}
      </div>
    </div>
  );
}

export interface PnLSummaryProps {
  totalValue: number;
  dayChange: number;
  dayChangePct: number;
  totalPnl: number;
  totalPnlPct: number;
}

export function PnLDisplay({ totalValue, dayChange, dayChangePct, totalPnl, totalPnlPct }: PnLSummaryProps) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <SummaryCard
        label="Portfolio Value"
        value={totalValue}
        icon={<Wallet className="text-accent h-4 w-4" />}
        iconBg="bg-accent-muted"
        showSign={false}
        format={(n) => formatPrice(n)}
      />
      <SummaryCard
        label="Day Change ($)"
        value={dayChange}
        subValue={formatPercent(dayChangePct)}
        icon={
          dayChange >= 0 ? (
            <TrendingUp className="text-success h-4 w-4" />
          ) : (
            <TrendingDown className="text-danger h-4 w-4" />
          )
        }
        iconBg={dayChange >= 0 ? "bg-success-muted" : "bg-danger-muted"}
        showSign
        format={(n) => formatPrice(n)}
      />
      <SummaryCard
        label="Total P&L ($)"
        value={totalPnl}
        subValue={formatPercent(totalPnlPct)}
        icon={
          totalPnl >= 0 ? (
            <TrendingUp className="text-success h-4 w-4" />
          ) : (
            <TrendingDown className="text-danger h-4 w-4" />
          )
        }
        iconBg={totalPnl >= 0 ? "bg-success-muted" : "bg-danger-muted"}
        showSign
        format={(n) => formatPrice(n)}
      />
      <SummaryCard
        label="Total P&L (%)"
        value={totalPnlPct}
        icon={<BarChart2 className={cn("h-4 w-4", priceChangeColor(totalPnlPct))} />}
        iconBg={totalPnlPct >= 0 ? "bg-success-muted" : "bg-danger-muted"}
        showSign
        format={(n) => `${n.toFixed(2)}%`}
      />
    </div>
  );
}
