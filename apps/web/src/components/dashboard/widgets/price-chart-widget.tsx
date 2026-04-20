"use client";
import { useEffect, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type UTCTimestamp,
} from "lightweight-charts";
import { cn } from "@/lib/utils";

interface PriceChartProps {
  symbol?: string;
  interval?: "1m" | "5m" | "15m" | "1h" | "4h" | "1d";
}

const INTERVALS: PriceChartProps["interval"][] = ["1m", "5m", "15m", "1h", "4h", "1d"];

function generateCandles(count: number, base = 220): CandlestickData<UTCTimestamp>[] {
  const out: CandlestickData<UTCTimestamp>[] = [];
  let last = base;
  const now = Math.floor(Date.now() / 1000);
  for (let i = count; i > 0; i--) {
    const drift = (Math.random() - 0.48) * 1.6;
    const open = last;
    const close = Math.max(1, open + drift);
    const high = Math.max(open, close) + Math.random() * 0.8;
    const low = Math.min(open, close) - Math.random() * 0.8;
    out.push({
      time: (now - i * 60) as UTCTimestamp,
      open,
      high,
      low,
      close,
    });
    last = close;
  }
  return out;
}

export function PriceChartWidget({ symbol = "AAPL", interval = "5m" }: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const [activeInterval, setActiveInterval] = useState(interval);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: "transparent" },
        textColor: "#8888a0",
        fontFamily: "JetBrains Mono, monospace",
      },
      grid: {
        vertLines: { color: "#1e1e2e" },
        horzLines: { color: "#1e1e2e" },
      },
      timeScale: {
        borderColor: "#1e1e2e",
        timeVisible: true,
      },
      rightPriceScale: { borderColor: "#1e1e2e" },
      crosshair: { mode: 1 },
      autoSize: true,
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderUpColor: "#22c55e",
      borderDownColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    });

    series.setData(generateCandles(100));

    chartRef.current = chart;
    seriesRef.current = series;

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [activeInterval, symbol]);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="text-sm">
          <span className="font-semibold">{symbol}</span>
          <span className="text-muted ml-2 text-xs">demo data</span>
        </div>
        <div className="flex gap-1">
          {INTERVALS.map((iv) => (
            <button
              key={iv}
              type="button"
              onClick={() => setActiveInterval(iv)}
              className={cn(
                "rounded px-2 py-0.5 text-[11px] transition-colors",
                activeInterval === iv
                  ? "bg-accent-muted text-accent"
                  : "text-muted hover:text-foreground",
              )}
            >
              {iv}
            </button>
          ))}
        </div>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1" />
    </div>
  );
}
