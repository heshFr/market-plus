"use client";
import { motion, type Variants } from "framer-motion";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const ORB_VARIANTS: Variants = {
  animate: (i: number) => ({
    y: [0, -30, 0],
    x: [0, i % 2 === 0 ? 20 : -20, 0],
    scale: [1, 1.05, 1],
    transition: {
      duration: 8 + i * 2,
      repeat: Infinity,
      ease: [0.42, 0, 0.58, 1],
    },
  }),
};

function GridLines() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.04]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="hero-grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hero-grid)" />
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
    </div>
  );
}

function GradientOrbs() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {[
        { className: "top-1/4 -left-32 h-[500px] w-[500px] bg-accent/20", i: 0 },
        { className: "top-1/3 -right-48 h-[600px] w-[600px] bg-blue-500/15", i: 1 },
        { className: "bottom-1/4 left-1/3 h-[400px] w-[400px] bg-cyan-500/10", i: 2 },
      ].map(({ className, i }) => (
        <motion.div
          key={i}
          custom={i}
          variants={ORB_VARIANTS}
          animate="animate"
          className={cn("absolute rounded-full blur-3xl", className)}
        />
      ))}
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center">
      <GridLines />
      <GradientOrbs />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative z-10 max-w-4xl"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-muted px-4 py-1.5 text-xs font-medium text-accent"
        >
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
          </span>
          Live market data across 200+ instruments
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="mb-6 text-5xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl"
        >
          Real-Time Market Intelligence,{" "}
          <span className="bg-gradient-to-r from-accent via-blue-400 to-cyan-400 bg-clip-text text-transparent">
            Powered by AI
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6 }}
          className="mx-auto mb-10 max-w-2xl text-lg text-muted sm:text-xl"
        >
          MarketPulse delivers institutional-grade market data, AI-driven sentiment analysis, and
          intelligent alerts — all in a single premium dashboard built for serious traders.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6 }}
          className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
        >
          <Link
            href="/register"
            className={cn(
              "group inline-flex items-center gap-2 rounded-xl bg-accent px-7 py-3.5 font-semibold text-white",
              "transition-all duration-200 hover:bg-accent-hover hover:shadow-glow-accent",
            )}
          >
            Get Started Free
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          <Link
            href="/dashboard"
            className={cn(
              "inline-flex items-center gap-2 rounded-xl border border-border bg-card/60 px-7 py-3.5 font-semibold text-foreground",
              "transition-all duration-200 hover:bg-card-hover hover:border-border-hover backdrop-blur-sm",
            )}
          >
            <Play className="h-4 w-4 fill-current" />
            View Demo
          </Link>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.6 }}
          className="mt-6 text-sm text-muted"
        >
          No credit card required. Free tier includes 10 alerts and 5 watchlist items.
        </motion.p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.0, duration: 1 }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2"
      >
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs text-muted">Scroll to explore</span>
          <div className="h-10 w-6 rounded-full border border-border/60 p-1">
            <motion.div
              animate={{ y: [0, 14, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className="h-2 w-2 rounded-full bg-accent/70"
            />
          </div>
        </div>
      </motion.div>
    </section>
  );
}
