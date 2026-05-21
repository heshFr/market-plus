"use client";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import {
  Zap,
  Brain,
  Bell,
  BarChart3,
  Globe2,
  LayoutDashboard,
} from "lucide-react";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: Zap,
    title: "Real-Time Data",
    description:
      "Sub-second price updates via WebSocket streams across equities, crypto, forex, and commodities. Never miss a market move.",
    accent: "text-accent",
    glow: "group-hover:shadow-glow-accent",
    bg: "bg-accent-muted",
  },
  {
    icon: Brain,
    title: "AI Sentiment Analysis",
    description:
      "LLM-powered news sentiment scoring across thousands of sources. Understand market mood before it moves prices.",
    accent: "text-blue-400",
    glow: "group-hover:shadow-[0_0_20px_rgba(96,165,250,0.3)]",
    bg: "bg-blue-500/10",
  },
  {
    icon: Bell,
    title: "Smart Alerts",
    description:
      "Build rule-based alerts on price thresholds, sentiment shifts, volume spikes, and technical signals. Delivered instantly.",
    accent: "text-cyan-400",
    glow: "group-hover:shadow-[0_0_20px_rgba(34,211,238,0.3)]",
    bg: "bg-cyan-500/10",
  },
  {
    icon: BarChart3,
    title: "Portfolio Tracking",
    description:
      "Monitor P&L, asset allocation, and sector exposure in real time. Advanced analytics surface opportunities and risks.",
    accent: "text-success",
    glow: "group-hover:shadow-glow-success",
    bg: "bg-success-muted",
  },
  {
    icon: Globe2,
    title: "Global Coverage",
    description:
      "200+ instruments spanning US, European, and Asian markets. One unified platform for all your global market intelligence needs.",
    accent: "text-purple-400",
    glow: "group-hover:shadow-[0_0_20px_rgba(192,132,252,0.3)]",
    bg: "bg-purple-500/10",
  },
  {
    icon: LayoutDashboard,
    title: "Custom Dashboards",
    description:
      "Drag-and-drop widget grid lets you build the exact workspace you need. Save multiple layouts for different market contexts.",
    accent: "text-warning",
    glow: "group-hover:shadow-[0_0_20px_rgba(245,158,11,0.3)]",
    bg: "bg-warning-muted",
  },
];

import type { Variants } from "framer-motion";

const CARD_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] },
  }),
};

function FeatureCard({
  feature,
  index,
}: {
  feature: (typeof FEATURES)[0];
  index: number;
}) {
  const Icon = feature.icon;
  return (
    <motion.div
      custom={index}
      variants={CARD_VARIANTS}
      className={cn(
        "group relative rounded-2xl border border-border bg-card p-6",
        "transition-all duration-300 hover:border-border-hover hover:bg-card-hover",
        feature.glow,
      )}
    >
      <div className={cn("mb-4 inline-flex rounded-xl p-3", feature.bg)}>
        <Icon className={cn("h-6 w-6", feature.accent)} />
      </div>
      <h3 className="mb-2 text-lg font-semibold text-foreground">{feature.title}</h3>
      <p className="text-sm leading-relaxed text-muted">{feature.description}</p>

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 h-px rounded-b-2xl bg-gradient-to-r opacity-0 transition-opacity duration-300 group-hover:opacity-100",
          "from-transparent via-current to-transparent",
          feature.accent,
        )}
      />
    </motion.div>
  );
}

export function FeatureShowcase() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="mb-16 text-center"
        >
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent">
            Platform Capabilities
          </p>
          <h2 className="mb-4 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Everything a serious trader{" "}
            <span className="bg-gradient-to-r from-accent via-blue-400 to-cyan-400 bg-clip-text text-transparent">
              actually needs
            </span>
          </h2>
          <p className="mx-auto max-w-2xl text-lg text-muted">
            Built ground-up for speed and clarity. No bloat, no noise — just the signals that
            matter.
          </p>
        </motion.div>

        <motion.div
          ref={ref}
          initial="hidden"
          animate={inView ? "visible" : "hidden"}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((feature, i) => (
            <FeatureCard key={feature.title} feature={feature} index={i} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
