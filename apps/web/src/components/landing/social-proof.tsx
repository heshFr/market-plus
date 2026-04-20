"use client";
import { motion, useInView, useMotionValue, useSpring, animate } from "framer-motion";
import { useRef, useEffect, useState } from "react";
import { Users, BarChart2, Bell, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

const STATS = [
  {
    icon: Users,
    value: 50000,
    label: "Active Users",
    display: (n: number) => `${Math.round(n / 1000)}K+`,
    accent: "text-accent",
    bg: "bg-accent-muted",
  },
  {
    icon: BarChart2,
    value: 200,
    label: "Markets Tracked",
    display: (n: number) => `${Math.round(n)}+`,
    accent: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  {
    icon: Bell,
    value: 1000000,
    label: "Alerts Delivered",
    display: (n: number) => `${(n / 1000000).toFixed(1)}M+`,
    accent: "text-cyan-400",
    bg: "bg-cyan-500/10",
  },
  {
    icon: Shield,
    value: 99.9,
    label: "Uptime SLA",
    display: (n: number) => `${n.toFixed(1)}%`,
    accent: "text-success",
    bg: "bg-success-muted",
  },
];

function CountUp({
  to,
  display,
  started,
}: {
  to: number;
  display: (n: number) => string;
  started: boolean;
}) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!started) return;
    const controls = animate(0, to, {
      duration: 2.2,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [started, to]);

  return (
    <span className="font-mono tabular-nums">{display(started ? value : 0)}</span>
  );
}

export function SocialProof() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="relative px-6 py-24 overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/5 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="mb-16 text-center"
          ref={ref}
        >
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent">
            By the Numbers
          </p>
          <h2 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
            Trusted by traders{" "}
            <span className="bg-gradient-to-r from-accent via-blue-400 to-cyan-400 bg-clip-text text-transparent">
              worldwide
            </span>
          </h2>
          <p className="mx-auto max-w-xl text-lg text-muted">
            From individual traders to institutional desks, MarketPulse scales to every workflow.
          </p>
        </motion.div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 32 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: i * 0.12, ease: "easeOut" }}
                className={cn(
                  "relative rounded-2xl border border-border bg-card p-6 text-center",
                  "transition-all duration-300 hover:border-border-hover hover:bg-card-hover",
                )}
              >
                <div className={cn("mx-auto mb-4 inline-flex rounded-xl p-3", stat.bg)}>
                  <Icon className={cn("h-6 w-6", stat.accent)} />
                </div>
                <p className={cn("mb-1 text-4xl font-extrabold tracking-tight", stat.accent)}>
                  <CountUp to={stat.value} display={stat.display} started={inView} />
                </p>
                <p className="text-sm text-muted">{stat.label}</p>
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-16 rounded-2xl border border-border bg-card/50 p-8 text-center backdrop-blur-sm"
        >
          <blockquote className="mx-auto max-w-2xl">
            <p className="mb-6 text-xl italic text-foreground/90">
              "MarketPulse completely changed how I monitor my portfolio. The AI sentiment analysis
              caught a sector rotation two days before the headlines did."
            </p>
            <footer className="flex items-center justify-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-muted text-sm font-bold text-accent">
                JK
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-foreground">James K.</p>
                <p className="text-xs text-muted">Hedge Fund Analyst, London</p>
              </div>
            </footer>
          </blockquote>
        </motion.div>
      </div>
    </section>
  );
}
