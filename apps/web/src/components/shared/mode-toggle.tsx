"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";

type Mode = "learn" | "expert";

export function ModeToggle({ initialMode = "learn", className = "" }: { initialMode?: Mode; className?: string }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const utils = trpc.useUtils();
  const setUiMode = trpc.user.setUiMode.useMutation({
    onSuccess: () => {
      utils.user.getProfile.invalidate();
    },
  });

  function pick(next: Mode) {
    if (mode === next || setUiMode.isPending) return;
    setMode(next);
    setUiMode.mutate({ uiMode: next });
  }

  const isLearn = mode === "learn";

  return (
    <div
      className={`relative inline-flex items-center rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-0.5 text-xs font-medium select-none ${className}`}
      role="tablist"
      aria-label="Reading mode"
    >
      <span
        aria-hidden
        className="absolute inset-y-0.5 w-1/2 rounded-full bg-[var(--color-raised)] transition-transform duration-300 ease-out"
        style={{ transform: isLearn ? "translateX(0%)" : "translateX(100%)" }}
      />
      <button
        type="button"
        role="tab"
        aria-selected={isLearn}
        onClick={() => pick("learn")}
        className={`relative z-10 px-3.5 py-1.5 rounded-full transition-colors ${isLearn ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
      >
        Learn
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={!isLearn}
        onClick={() => pick("expert")}
        className={`relative z-10 px-3.5 py-1.5 rounded-full transition-colors ${!isLearn ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
      >
        Expert
      </button>
    </div>
  );
}
