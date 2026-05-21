"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Newspaper,
  Sparkles,
  Bell,
  Briefcase,
  Settings,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Star,
  Trophy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark, BrandWordmark } from "@/components/shared/brand-mark";

const NAV = [
  { href: "/dashboard",    label: "Dashboard",    icon: LayoutDashboard, hint: "Today's brief" },
  { href: "/smart-money",  label: "Smart Money",  icon: TrendingUp,      hint: "FII · OI · blocks" },
  { href: "/insights",     label: "Insights",     icon: Sparkles,        hint: "Open calls" },
  { href: "/news",         label: "News",         icon: Newspaper,       hint: "The wire" },
  { href: "/track-record", label: "Track Record", icon: Trophy,          hint: "Hits & misses" },
  { href: "/watchlist",    label: "Watchlist",    icon: Star,            hint: "Your symbols" },
  { href: "/alerts",       label: "Alerts",       icon: Bell,            hint: "Custom signals" },
  { href: "/portfolio",    label: "Portfolio",    icon: Briefcase,       hint: "Holdings" },
  { href: "/settings",     label: "Settings",     icon: Settings,        hint: "Preferences" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/70 backdrop-blur-md transition-[width] duration-300 ease-out",
        collapsed ? "w-[68px]" : "w-64",
      )}
    >
      {/* Brand row */}
      <div className="flex h-16 items-center justify-between border-b border-[var(--color-border-subtle)] px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <BrandMark size={28} />
          {!collapsed && <BrandWordmark className="text-base text-[var(--color-text-primary)]" />}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="rounded-md p-1.5 text-[var(--color-text-tertiary)] transition-colors hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)]"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p
          className={cn(
            "mb-2 px-3 text-[9px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)] transition-opacity",
            collapsed && "opacity-0",
          )}
        >
          Navigate
        </p>
        <ul className="space-y-0.5">
          {NAV.map(({ href, label, hint, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200",
                    active
                      ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]/60 hover:text-[var(--color-text-primary)]",
                  )}
                  title={collapsed ? label : undefined}
                >
                  {/* Active accent rail */}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full"
                      style={{
                        background: "linear-gradient(180deg, var(--color-up) 0%, var(--color-neutral) 100%)",
                      }}
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-tertiary)] group-hover:text-[var(--color-text-secondary)]",
                    )}
                  />
                  {!collapsed && (
                    <span className="flex-1 truncate">
                      <span className="block leading-tight">{label}</span>
                      {!active ? (
                        <span className="block text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                          {hint}
                        </span>
                      ) : null}
                    </span>
                  )}
                  {active && !collapsed ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)] pulse-live" />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom badge */}
      <div className="border-t border-[var(--color-border-subtle)] p-3">
        {collapsed ? (
          <div className="flex justify-center">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-up)] pulse-live" />
          </div>
        ) : (
          <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/40 px-3 py-2.5">
            <p className="text-[9px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              India launch · beta
            </p>
            <p className="mt-1 font-display text-xs text-[var(--color-text-secondary)]">
              We publish every call. Hit or miss.
            </p>
            <Link
              href="/track-record"
              className="mt-2 inline-block text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-primary)] underline-offset-4 hover:underline"
            >
              Track record →
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
