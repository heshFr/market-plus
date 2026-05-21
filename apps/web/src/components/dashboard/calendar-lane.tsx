"use client";

import Link from "next/link";
import { trpc } from "@/lib/trpc";

function dayParts(d: Date): { day: string; month: string; weekday: string; hh: string } {
  return {
    day: d.toLocaleDateString("en-IN", { day: "2-digit" }),
    month: d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
    weekday: d.toLocaleDateString("en-IN", { weekday: "short" }).toUpperCase(),
    hh: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }),
  };
}

function severityChip(sev: string | null) {
  const meta: Record<string, { label: string; color: string; bg: string }> = {
    critical: { label: "Critical", color: "var(--color-down)", bg: "rgba(194,84,80,0.12)" },
    high:     { label: "High",     color: "var(--color-neutral)", bg: "rgba(201,168,106,0.16)" },
    medium:   { label: "Medium",   color: "var(--color-text-secondary)", bg: "var(--color-canvas)" },
  };
  const m = meta[sev ?? "medium"] ?? meta.medium;
  return (
    <span
      className="inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider"
      style={{ color: m!.color, background: m!.bg }}
    >
      {m!.label}
    </span>
  );
}

export function CalendarLane() {
  const events = trpc.events.upcomingScheduled.useQuery({ days: 14, limit: 12 }, { staleTime: 5 * 60_000 });
  const rows = events.data ?? [];

  return (
    <section
      aria-label="Upcoming scheduled events"
      className="glass-card gradient-border rounded-2xl p-5"
    >
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">Calendar · 14 days</p>
          <h2 className="mt-1 font-display text-2xl text-[var(--color-text-primary)]">What's coming</h2>
        </div>
        <p className="hidden text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] sm:block">
          Scroll →
        </p>
      </header>

      {events.isLoading ? (
        <div className="mt-4 flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-32 w-[240px] flex-shrink-0 rounded-lg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-text-tertiary)]">
          No scheduled macro events in the next two weeks. We pull NSE/BSE/RBI/FRED calendars hourly.
        </p>
      ) : (
        <div className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {rows.map((e) => {
            const occ = new Date(e.occurredAt);
            const parts = dayParts(occ);
            const cat = e.categories?.[0] ?? "event";
            return (
              <Link
                key={e.id}
                href={`/event/${e.id}`}
                className="group flex min-h-[152px] w-[260px] flex-shrink-0 snap-start flex-col justify-between rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-4 transition-colors hover:border-[var(--color-border-strong)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono-numbers text-3xl leading-none text-[var(--color-text-primary)]">{parts.day}</span>
                    <div className="flex flex-col text-[9px] uppercase leading-tight tracking-[0.16em] text-[var(--color-text-tertiary)]">
                      <span>{parts.month}</span>
                      <span>{parts.weekday}</span>
                    </div>
                  </div>
                  {severityChip(e.severity ?? null)}
                </div>
                <div className="space-y-1.5">
                  <p className="line-clamp-2 font-display text-sm leading-snug text-[var(--color-text-primary)]">
                    {e.title}
                  </p>
                  <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                    <span>{cat}</span>
                    <span className="font-mono-numbers">{parts.hh}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
