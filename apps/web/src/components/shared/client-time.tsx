"use client";

import { useEffect, useState } from "react";

interface ClientTimeProps {
  /** A date, Date object, ISO string, or anything `new Date(...)` accepts. */
  date: Date | string | number | null | undefined;
  /** Formatter to apply once the client has mounted. */
  format?: "relative" | "datetime" | "date" | "time";
  /** Fallback string shown during SSR / before mount. Default "—". */
  fallback?: string;
  className?: string;
}

function relative(d: Date): string {
  const ms = Date.now() - d.getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/**
 * Renders a time string on the client only — avoids SSR/CSR hydration
 * mismatches caused by `Date.now()` / locale-formatting drift between the
 * server-render time and the client-mount time.
 */
export function ClientTime({ date, format = "relative", fallback = "—", className }: ClientTimeProps) {
  const [text, setText] = useState(fallback);

  useEffect(() => {
    if (!date) {
      setText(fallback);
      return;
    }
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) {
      setText(fallback);
      return;
    }
    switch (format) {
      case "relative":
        setText(relative(d));
        break;
      case "datetime":
        setText(d.toLocaleString("en-IN"));
        break;
      case "date":
        setText(d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }));
        break;
      case "time":
        setText(d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
        break;
    }
  }, [date, format, fallback]);

  return (
    <span className={className} suppressHydrationWarning>
      {text}
    </span>
  );
}
