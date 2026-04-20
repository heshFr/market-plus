"use client";
import { Bell, BellRing } from "lucide-react";
import Link from "next/link";
import { AssetChip } from "@/components/shared/asset-chip";
import { formatRelativeTime } from "@/lib/format";
import type { AssetType } from "@marketpulse/shared";

interface AlertRow {
  id: string;
  enabled: boolean;
  name: string;
  symbol: string;
  type: AssetType;
  conditionLabel: string;
  triggeredAt?: string;
}

const SAMPLE: AlertRow[] = [
  {
    id: "1",
    enabled: true,
    name: "AAPL breakout",
    symbol: "AAPL",
    type: "stock",
    conditionLabel: "Price > $245",
    triggeredAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
  },
  {
    id: "2",
    enabled: true,
    name: "BTC volatility spike",
    symbol: "BTC-USD",
    type: "crypto",
    conditionLabel: "24h change > 5%",
  },
  {
    id: "3",
    enabled: false,
    name: "Gold safe-haven bid",
    symbol: "GC=F",
    type: "commodity",
    conditionLabel: "Price > $2,100",
  },
  {
    id: "4",
    enabled: true,
    name: "S&P 500 sentiment turn",
    symbol: "^GSPC",
    type: "index",
    conditionLabel: "AI sentiment crosses bearish",
  },
];

export function AlertsWidget({ rules = SAMPLE }: { rules?: AlertRow[] } = {}) {
  return (
    <div className="flex h-full flex-col gap-3">
      <ul className="divide-border flex-1 divide-y overflow-auto">
        {rules.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-2.5">
            {r.triggeredAt ? (
              <BellRing className="text-warning h-4 w-4 shrink-0" />
            ) : (
              <Bell className={r.enabled ? "text-accent h-4 w-4 shrink-0" : "text-muted h-4 w-4 shrink-0"} />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{r.name}</span>
                <AssetChip symbol={r.symbol} type={r.type} />
              </div>
              <div className="text-muted mt-0.5 text-[11px]">
                {r.conditionLabel}
                {r.triggeredAt && ` · triggered ${formatRelativeTime(r.triggeredAt)}`}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Link
        href="/alerts"
        className="border-border hover:bg-card-hover rounded-md border px-3 py-1.5 text-center text-xs transition-colors"
      >
        Manage alerts →
      </Link>
    </div>
  );
}
