"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, BrandWordmark } from "@/components/shared/brand-mark";
import { GradientMeshBg } from "@/components/3d/gradient-mesh-bg";

interface PublicShellProps {
  children: ReactNode;
  /** Highlight which top-nav link is active. */
  active?: "track-record" | "methodology" | "terms" | "privacy";
  /** Hide footer when not desired (e.g. on auth pages). */
  hideFooter?: boolean;
}

const NAV_LINKS: Array<{ id: NonNullable<PublicShellProps["active"]>; href: string; label: string }> = [
  { id: "track-record", href: "/track-record", label: "Track Record" },
  { id: "methodology",  href: "/methodology",  label: "Methodology" },
];

export function PublicShell({ children, active, hideFooter }: PublicShellProps) {
  return (
    <div className="relative isolate min-h-screen bg-[var(--color-canvas)]">
      <GradientMeshBg />
      <nav className="sticky top-0 z-30 border-b border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={28} />
            <BrandWordmark className="text-base" />
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.id}
                href={l.href}
                className={`rounded-md px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] transition-colors ${
                  active === l.id
                    ? "text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="hidden rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] sm:inline-block"
            >
              Guest →
            </Link>
            <Link
              href="/login"
              className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="btn-magnetic rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-canvas)]"
            >
              Start free →
            </Link>
          </div>
        </div>
      </nav>

      {children}

      {hideFooter ? null : (
        <footer className="border-t border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 backdrop-blur">
          <div className="mx-auto max-w-6xl px-5 py-10 text-[11px] leading-relaxed text-[var(--color-text-tertiary)]">
            <p>
              MarketPulse provides educational information and AI-generated analysis of publicly available data.
              We are not a registered investment advisor or research analyst. Nothing on this platform constitutes a
              recommendation to buy, sell, or hold any security or asset. Past events do not predict future results.
              You may lose money. Consult a qualified professional before making financial decisions.
            </p>
            <nav className="mt-3 flex flex-wrap gap-x-4 gap-y-1 uppercase tracking-[0.18em]">
              <Link href="/methodology" className="hover:text-[var(--color-text-secondary)]">Methodology</Link>
              <Link href="/track-record" className="hover:text-[var(--color-text-secondary)]">Track Record</Link>
              <Link href="/terms" className="hover:text-[var(--color-text-secondary)]">Terms</Link>
              <Link href="/privacy" className="hover:text-[var(--color-text-secondary)]">Privacy</Link>
            </nav>
          </div>
        </footer>
      )}
    </div>
  );
}
