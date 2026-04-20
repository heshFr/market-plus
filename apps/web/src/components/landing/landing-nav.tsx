"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { Activity } from "lucide-react";
import { cn } from "@/lib/utils";

export function LandingNav() {
  const { scrollY } = useScroll();
  const blur = useTransform(scrollY, [0, 80], [0, 12]);
  const bg = useTransform(scrollY, [0, 80], ["rgba(10,10,15,0)", "rgba(10,10,15,0.85)"]);
  const borderOpacity = useTransform(scrollY, [0, 80], [0, 1]);

  return (
    <motion.nav
      style={{ backgroundColor: bg }}
      className="fixed top-0 left-0 right-0 z-50 border-b"
    >
      <motion.div
        style={{ opacity: borderOpacity }}
        className="absolute inset-x-0 bottom-0 h-px bg-border"
      />
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-muted">
            <Activity className="h-4 w-4 text-accent" />
          </div>
          <span className="font-semibold text-foreground">MarketPulse</span>
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          {[
            { label: "Features", href: "#features" },
            { label: "Demo", href: "#demo" },
            { label: "Pricing", href: "/pricing" },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm text-muted transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden text-sm text-muted transition-colors hover:text-foreground sm:inline"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className={cn(
              "rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white",
              "transition-all duration-200 hover:bg-accent-hover",
            )}
          >
            Get Started
          </Link>
        </div>
      </div>
    </motion.nav>
  );
}
