"use client";

import { useRef, type ReactNode, type MouseEvent } from "react";

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** Tailwind/raw class string applied to the inner content wrapper. */
  innerClassName?: string;
  /** Reactive accent color for the spotlight halo. */
  accent?: string;
}

/**
 * Mouse-tracking spotlight card with chromatic gradient border. A radial
 * glow follows the cursor; a `tilt-3d` micro-rotation hints depth without
 * being motion-sick on long sessions.
 */
export function SpotlightCard({
  children,
  className = "",
  innerClassName = "",
  accent = "rgba(78, 164, 106, 0.18)",
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  function onMove(e: MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--mx", `${x}%`);
    el.style.setProperty("--my", `${y}%`);
  }

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      className={`group glass-card gradient-border tilt-3d relative isolate overflow-hidden rounded-2xl ${className}`}
      style={
        {
          "--mx": "50%",
          "--my": "50%",
        } as React.CSSProperties
      }
    >
      {/* Spotlight halo following the cursor */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background: `radial-gradient(420px circle at var(--mx) var(--my), ${accent}, transparent 60%)`,
        }}
      />
      <div className={`relative z-10 ${innerClassName}`}>{children}</div>
    </div>
  );
}
