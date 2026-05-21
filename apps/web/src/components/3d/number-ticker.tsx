"use client";

import { useEffect, useRef } from "react";
import { animate, useInView, useMotionValue, useTransform } from "framer-motion";
import { motion } from "framer-motion";

interface NumberTickerProps {
  value: number;
  /** Decimal places to render. */
  decimals?: number;
  /** Add a leading +/− sign and color the output. */
  signed?: boolean;
  /** Suffix (e.g. "%", "x"). */
  suffix?: string;
  /** Prefix (e.g. "$", "₹"). */
  prefix?: string;
  /** Animation duration in seconds. */
  duration?: number;
  className?: string;
}

/**
 * Spring-driven number counter. Eases from 0 (or the previous value) up to the
 * target. Re-animates whenever `value` changes. Hooks into framer-motion's
 * useInView so the animation only fires when the component is on-screen.
 */
export function NumberTicker({
  value,
  decimals = 0,
  signed = false,
  suffix,
  prefix,
  duration = 1.2,
  className = "",
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: false, amount: 0.2 });
  const motionValue = useMotionValue(0);
  const display = useTransform(motionValue, (latest) => {
    const sign = signed && latest > 0 ? "+" : "";
    const num = latest.toLocaleString("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${prefix ?? ""}${sign}${num}${suffix ?? ""}`;
  });

  useEffect(() => {
    if (!inView) return;
    const controls = animate(motionValue, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
    });
    return controls.stop;
  }, [value, inView, motionValue, duration]);

  const colorClass = signed
    ? value > 0
      ? "text-[var(--color-up)]"
      : value < 0
        ? "text-[var(--color-down)]"
        : ""
    : "";

  return (
    <motion.span ref={ref} className={`${colorClass} ${className}`}>
      {display}
    </motion.span>
  );
}
