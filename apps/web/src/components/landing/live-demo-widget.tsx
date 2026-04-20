"use client";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { TrendingUp, TrendingDown, Bell, Activity, Star } from "lucide-react";
import { cn } from "@/lib/utils";

const WATCHLIST = [
  { symbol: "AAPL", name: "Apple Inc.", price: "218.34", change: "+1.24%", up: true },
  { symbol: "TSLA", name: "Tesla Inc.", price: "247.92", change: "-2.11%", up: false },
  { symbol: "NVDA", name: "NVIDIA Corp.", price: "875.43", change: "+3.87%", up: true },
  { symbol: "MSFT", name: "Microsoft", price: "421.18", change: "+0.63%", up: true },
  { symbol: "AMZN", name: "Amazon.com", price: "192.76", change: "-0.44%", up: false },
];

const ALERTS = [
  { label: "BTC > $95,000", status: "Active", color: "text-success" },
  { label: "AAPL RSI > 70", status: "Triggered", color: "text-warning" },
  { label: "NVDA +5% move", status: "Active", color: "text-success" },
];

const BARS = [40, 55, 45, 70, 60, 80, 65, 90, 75, 85, 70, 95, 80, 88, 92];

function MiniChart() {
  const max = Math.max(...BARS);
  const points = BARS.map((v, i) => `${(i / (BARS.length - 1)) * 100},${100 - (v / max) * 100}`).join(
    " ",
  );
  const areaPoints = `0,100 ${points} 100,100`;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted">BTC / USD</p>
          <p className="text-lg font-semibold text-foreground">$94,521.00</p>
          <p className="text-xs font-medium text-success">+2.47% today</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-success-muted px-2.5 py-1">
          <Activity className="h-3.5 w-3.5 text-success" />
          <span className="text-xs font-medium text-success">Live</span>
        </div>
      </div>
      <svg viewBox="0 0 100 50" className="h-20 w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={areaPoints} fill="url(#chart-fill)" />
        <polyline
          points={points}
          fill="none"
          stroke="#22c55e"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

function WatchlistPanel() {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Star className="h-3.5 w-3.5 text-warning" />
          <span className="text-sm font-semibold text-foreground">Watchlist</span>
        </div>
        <span className="text-xs text-muted">5 assets</span>
      </div>
      <div className="divide-y divide-border">
        {WATCHLIST.map((item) => (
          <div key={item.symbol} className="flex items-center justify-between px-4 py-2.5">
            <div>
              <p className="text-xs font-semibold text-foreground">{item.symbol}</p>
              <p className="text-[10px] text-muted">{item.name}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-xs text-foreground">${item.price}</p>
              <p
                className={cn(
                  "inline-flex items-center gap-0.5 font-mono text-[10px] font-medium",
                  item.up ? "text-success" : "text-danger",
                )}
              >
                {item.up ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                {item.change}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlertsPanel() {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Bell className="h-3.5 w-3.5 text-accent" />
          <span className="text-sm font-semibold text-foreground">Smart Alerts</span>
        </div>
        <span className="rounded-full bg-accent-muted px-2 py-0.5 text-[10px] font-semibold text-accent">
          2 active
        </span>
      </div>
      <div className="divide-y divide-border">
        {ALERTS.map((alert) => (
          <div key={alert.label} className="flex items-center justify-between px-4 py-2.5">
            <span className="text-xs text-foreground">{alert.label}</span>
            <span className={cn("text-[10px] font-semibold", alert.color)}>{alert.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LiveDemoWidget() {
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
          ref={ref}
        >
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent">
            Dashboard Preview
          </p>
          <h2 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
            Your command center for{" "}
            <span className="bg-gradient-to-r from-accent via-blue-400 to-cyan-400 bg-clip-text text-transparent">
              every market
            </span>
          </h2>
          <p className="mx-auto max-w-xl text-lg text-muted">
            A fully customizable dashboard that puts real-time data, AI insights, and alerts at
            your fingertips.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="relative"
        >
          <div className="absolute -inset-px rounded-2xl bg-gradient-to-br from-accent/30 via-blue-500/20 to-cyan-500/20" />
          <div className="relative rounded-2xl border border-border bg-background/80 p-1 backdrop-blur-md">
            <div className="rounded-xl border border-border bg-card/60 p-3">
              <div className="mb-3 flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-danger/80" />
                <div className="h-2.5 w-2.5 rounded-full bg-warning/80" />
                <div className="h-2.5 w-2.5 rounded-full bg-success/80" />
                <span className="ml-2 text-xs text-muted">MarketPulse — Dashboard</span>
              </div>

              <div className="grid gap-3 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <MiniChart />
                </div>
                <div className="flex flex-col gap-3">
                  <WatchlistPanel />
                </div>
                <div className="lg:col-span-2">
                  <AlertsPanel />
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <p className="mb-2 text-xs text-muted">AI Sentiment</p>
                  <div className="space-y-2">
                    {[
                      { label: "Tech Sector", pct: 78, color: "bg-success" },
                      { label: "Crypto", pct: 62, color: "bg-accent" },
                      { label: "Energy", pct: 34, color: "bg-danger" },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="mb-1 flex justify-between text-[10px]">
                          <span className="text-muted">{item.label}</span>
                          <span className="text-foreground">{item.pct}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-border">
                          <div
                            className={cn("h-full rounded-full", item.color)}
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-t from-background/60 via-transparent to-transparent" />
        </motion.div>
      </div>
    </section>
  );
}
