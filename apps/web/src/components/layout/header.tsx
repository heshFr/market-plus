"use client";
import { Bell, Command, Moon, Search, Sun } from "lucide-react";
import { useThemeStore } from "@/stores/theme-store";
import { useNotificationStore } from "@/stores/notification-store";
import { useCommandPalette } from "@/hooks/use-command-palette";
import { PulseIndicator } from "@/components/shared/pulse-indicator";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { useEffect, useState } from "react";

const TICKER_META: Record<string, { label: string; decimals: number; prefix?: string }> = {
  NIFTY50:   { label: "Nifty 50",   decimals: 2 },
  BANKNIFTY: { label: "Bank Nifty", decimals: 2 },
  INDIAVIX:  { label: "VIX",        decimals: 2 },
  INRUSD:    { label: "INR/USD",    decimals: 4 },
  BRENT:     { label: "Brent",      decimals: 2, prefix: "$" },
  XAU:       { label: "Gold",       decimals: 2, prefix: "$" },
};

const DEMO_TICKER = {
  NIFTY50:   { price: 22_984.30, changePct:  0.42 },
  BANKNIFTY: { price: 48_716.10, changePct: -0.18 },
  INDIAVIX:  { price: 13.84,     changePct: -2.16 },
  INRUSD:    { price: 0.0120,    changePct:  0.08 },
  BRENT:     { price: 89.42,     changePct:  1.82 },
  XAU:       { price: 2_374.60,  changePct:  0.46 },
} as const;

function TickerRow() {
  const macro = trpc.prices.macroSnapshot.useQuery(undefined, {
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(i);
  }, []);

  return (
    <div className="flex items-center gap-5 overflow-x-auto pb-px text-xs">
      {(Object.keys(TICKER_META) as Array<keyof typeof TICKER_META>).map((sym) => {
        const meta = TICKER_META[sym]!;
        const live = macro.data?.[sym as keyof typeof DEMO_TICKER];
        const data = live ?? DEMO_TICKER[sym as keyof typeof DEMO_TICKER];
        if (!data) return null;
        const up = (data.changePct ?? 0) >= 0;
        return (
          <div key={sym} className="flex shrink-0 items-baseline gap-2">
            <span className="font-display text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              {meta.label}
            </span>
            <span className="font-mono-numbers text-sm text-[var(--color-text-primary)]">
              {meta.prefix ?? ""}
              {data.price.toLocaleString("en-IN", {
                minimumFractionDigits: meta.decimals,
                maximumFractionDigits: meta.decimals,
              })}
            </span>
            <span
              className="font-mono-numbers text-[10px]"
              style={{ color: up ? "var(--color-up)" : "var(--color-down)" }}
            >
              {up ? "+" : ""}
              {(data.changePct ?? 0).toFixed(2)}%
            </span>
          </div>
        );
      })}
      {/* Reactive pulse — tied to `tick` so it visibly updates per second */}
      <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{
            background: "var(--color-up)",
            opacity: 0.6 + 0.4 * Math.abs(Math.sin(tick / 1.4)),
          }}
        />
        Live · {macro.data ? "1m" : "Demo"}
      </span>
    </div>
  );
}

export function Header() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setNotificationOpen = useNotificationStore((s) => s.setOpen);
  const openPalette = useCommandPalette((s) => s.open);

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/85 backdrop-blur-md">
      {/* Row 1 — search + theme + notifications */}
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={openPalette}
          className={cn(
            "glass-card flex max-w-md flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]",
          )}
        >
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Search assets, events, insights, brokers…</span>
          <kbd className="hidden items-center gap-1 rounded border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-tertiary)] sm:flex">
            <Command className="h-3 w-3" />K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 text-xs text-[var(--color-text-secondary)] sm:inline-flex">
            <PulseIndicator color="green" />
            Live
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            className="btn-magnetic rounded-md p-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)]"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setNotificationOpen(true)}
            className="btn-magnetic relative rounded-md p-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-down)] px-1 text-[10px] font-semibold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Row 2 — live macro ticker */}
      <div className="border-t border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/40 px-4 py-2 sm:px-6">
        <TickerRow />
      </div>
    </header>
  );
}
