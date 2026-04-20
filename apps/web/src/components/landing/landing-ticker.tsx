"use client";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

const SAMPLE_TICKERS = [
  { symbol: "S&P 500", price: "5,847.32", change: "+0.84%", up: true },
  { symbol: "NASDAQ", price: "19,123.45", change: "+1.12%", up: true },
  { symbol: "Dow Jones", price: "43,256.78", change: "-0.23%", up: false },
  { symbol: "BTC/USD", price: "94,521.00", change: "+2.47%", up: true },
  { symbol: "ETH/USD", price: "3,412.88", change: "+1.93%", up: true },
  { symbol: "Gold", price: "2,348.60", change: "-0.31%", up: false },
  { symbol: "Crude Oil", price: "78.94", change: "-0.88%", up: false },
  { symbol: "EUR/USD", price: "1.0892", change: "+0.14%", up: true },
  { symbol: "GBP/USD", price: "1.2734", change: "+0.22%", up: true },
  { symbol: "FTSE 100", price: "8,103.44", change: "+0.55%", up: true },
  { symbol: "Nikkei 225", price: "39,847.21", change: "-0.41%", up: false },
  { symbol: "DAX", price: "18,652.30", change: "+0.76%", up: true },
  { symbol: "SOL/USD", price: "184.32", change: "+3.21%", up: true },
  { symbol: "USD/JPY", price: "153.47", change: "-0.08%", up: false },
  { symbol: "Hang Seng", price: "17,234.56", change: "-0.67%", up: false },
];

const DOUBLED = [...SAMPLE_TICKERS, ...SAMPLE_TICKERS];

function TickerItem({ item }: { item: (typeof SAMPLE_TICKERS)[0] }) {
  return (
    <div className="inline-flex items-center gap-2.5 px-5 py-2 whitespace-nowrap">
      <span className="text-xs font-semibold text-foreground">{item.symbol}</span>
      <span className="font-mono text-xs text-foreground/80">{item.price}</span>
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-mono text-xs font-medium",
          item.up ? "text-success" : "text-danger",
        )}
      >
        {item.up ? (
          <TrendingUp className="h-3 w-3" />
        ) : (
          <TrendingDown className="h-3 w-3" />
        )}
        {item.change}
      </span>
      <span className="text-border-hover">|</span>
    </div>
  );
}

export function LandingTicker() {
  return (
    <div className="relative overflow-hidden border-y border-border bg-card/30 py-1 backdrop-blur-sm">
      <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-24 bg-gradient-to-r from-background to-transparent" />
      <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-24 bg-gradient-to-l from-background to-transparent" />

      <motion.div
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
        className="flex w-max"
      >
        {DOUBLED.map((item, i) => (
          <TickerItem key={i} item={item} />
        ))}
      </motion.div>
    </div>
  );
}
