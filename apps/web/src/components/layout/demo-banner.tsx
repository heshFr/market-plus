"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase-browser";

/**
 * Shows a thin banner across the top of authenticated pages when the user is
 * NOT signed in (i.e. they clicked "Continue as guest"). Disappears once a real
 * session is detected.
 */
export function DemoBanner() {
  const [isGuest, setIsGuest] = useState<boolean | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setIsGuest(!data.session);
      } catch {
        if (!mounted) return;
        setIsGuest(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (isGuest !== true || dismissed) return null;

  return (
    <div className="relative z-20 border-b border-[var(--color-neutral)]/25 bg-[var(--color-neutral)]/10 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[var(--color-neutral)]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-neutral)] pulse-live" />
          Guest mode
          <span className="hidden text-[var(--color-text-secondary)] sm:inline">
            · full UI with demo data. Sign in to track watchlists, holdings, alerts.
          </span>
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/register"
            className="btn-magnetic rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-canvas)]"
          >
            Create account →
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-[var(--color-border-subtle)] px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Sign in
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
