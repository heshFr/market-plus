"use client";

import { SmartMoneyDashboard } from "@/components/smart-money/smart-money-dashboard";

export default function SmartMoneyPage() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-2 w-2 rounded-full bg-[var(--color-up)] pulse-live" />
          <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
            Institutional desk · India
          </p>
          <span className="rounded-full border border-[var(--color-neutral)]/30 bg-[var(--color-neutral)]/12 px-2 py-0.5 font-mono-numbers text-[9px] uppercase tracking-[0.16em] text-[var(--color-neutral)]">
            Demo wires
          </span>
        </div>
        <h1 className="mt-2 font-display text-6xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
          <span className="text-gradient-up">Smart Money</span>
        </h1>
        <p className="mt-3 max-w-3xl text-base text-[var(--color-text-secondary)]">
          The five wires every Indian institutional desk watches at 9:00 IST. <strong>FII / DII flows</strong>{" "}
          (cash + F&O), <strong>open-interest movers</strong> (long buildup, short buildup, unwinding, covering),{" "}
          <strong>block & bulk deals</strong> with named parties, <strong>Nifty options chain</strong> with Greeks,
          PCR + Max Pain, and a live <strong>sector rotation heatmap</strong>. Connected to our prediction engine:
          we cross-reference flows against fresh insights to flag where the smart money is positioning.
        </p>
      </header>

      <SmartMoneyDashboard />
    </div>
  );
}
