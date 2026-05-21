"use client";

import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const spring = {
  type: "spring" as const,
  stiffness: 240,
  damping: 28,
  mass: 0.6,
};

/**
 * Wraps page content with a per-route spring transition. Mount once near the
 * root of the (app) layout. AnimatePresence keys off the pathname so each
 * navigation triggers a cross-fade with a 6px Y lift.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
        transition={spring}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
