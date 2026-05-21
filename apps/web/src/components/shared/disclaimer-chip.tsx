"use client";

import { useState } from "react";

export function DisclaimerChip({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1 rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] transition-colors ${className}`}
        aria-label="Read full disclaimer"
      >
        <span aria-hidden>i</span>
        Not advice. Educational.
      </button>
      {open ? <DisclaimerModal onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function DisclaimerModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal
      aria-label="Full disclaimer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-w-lg rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-secondary)] shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-xl text-[var(--color-text-primary)] mb-3">Disclaimer</h2>
        <p className="leading-relaxed">
          MarketPulse provides educational information and AI-generated analysis of publicly available data.
          We are not a registered investment advisor or research analyst. Nothing on this platform constitutes a
          recommendation to buy, sell, or hold any security or asset. Past events do not predict future results.
          You may lose money. Consult a qualified professional before making financial decisions.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex rounded-md border border-[var(--color-border-strong)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-raised)]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
