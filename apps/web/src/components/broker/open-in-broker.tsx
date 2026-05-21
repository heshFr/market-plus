"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";

type Broker = "groww" | "zerodha" | "upstox" | "angelone";

const BROKER_LABEL: Record<Broker, string> = {
  groww: "Groww",
  zerodha: "Zerodha (Kite)",
  upstox: "Upstox",
  angelone: "Angel One",
};

function deepLink(broker: Broker, symbol: string): string {
  const sym = symbol.toUpperCase();
  switch (broker) {
    case "groww":
      // Groww shows a stock page by ISIN-style slug; the symbol-slug works for NSE-listed.
      return `https://groww.in/stocks/${sym.toLowerCase()}`;
    case "zerodha":
      // Kite's order ticket: open instrument
      return `https://kite.zerodha.com/static/build/marketwatch.html?symbol=NSE:${sym}`;
    case "upstox":
      return `https://upstox.com/stocks/${sym.toLowerCase()}`;
    case "angelone":
      return `https://www.angelone.in/order-now?symbol=${sym}&exchange=NSE`;
  }
}

export function OpenInBroker({ symbol }: { symbol: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
      >
        <ExternalLink className="h-3 w-3" />
        Open in broker
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-lg">
          {(Object.keys(BROKER_LABEL) as Broker[]).map((b) => (
            <a
              key={b}
              href={deepLink(b, symbol)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-3 py-2 text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-text-primary)]"
            >
              {BROKER_LABEL[b]}
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
