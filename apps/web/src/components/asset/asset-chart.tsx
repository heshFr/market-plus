"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type SeriesMarker,
  type UTCTimestamp,
} from "lightweight-charts";
import { trpc } from "@/lib/trpc";

interface InsightMarker {
  when: Date;
  direction: "up" | "down" | "unclear";
  status?: "hit" | "miss" | "pending";
}

interface AssetChartProps {
  symbol: string;
  height?: number;
  /** Newer prop with resolution status. */
  insightMarkers?: InsightMarker[];
  /** Backwards-compat: simpler shape used by the existing asset page. */
  insightTimestamps?: Array<{ when: Date; direction: "up" | "down" | "unclear" }>;
}

type Range = "30d" | "90d" | "180d" | "365d";

const RANGE_DAYS: Record<Range, number> = {
  "30d": 30,
  "90d": 90,
  "180d": 180,
  "365d": 365,
};

const RANGE_LABEL: Record<Range, string> = {
  "30d": "1M",
  "90d": "3M",
  "180d": "6M",
  "365d": "1Y",
};

function readVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function AssetChart({
  symbol,
  height = 320,
  insightMarkers,
  insightTimestamps,
}: AssetChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const [range, setRange] = useState<Range>("90d");
  const [hover, setHover] = useState<{ price: number; time: Date } | null>(null);

  const markers: InsightMarker[] = useMemo(() => {
    if (insightMarkers && insightMarkers.length > 0) return insightMarkers;
    if (insightTimestamps) return insightTimestamps.map((m) => ({ ...m, status: "pending" as const }));
    return [];
  }, [insightMarkers, insightTimestamps]);

  const history = trpc.prices.history.useQuery(
    { symbol, days: RANGE_DAYS[range] },
    { staleTime: 60_000 },
  );

  const lineData = useMemo<LineData<UTCTimestamp>[]>(() => {
    if (!history.data) return [];
    return history.data
      .slice()
      .reverse()
      .map((row) => ({
        time: Math.floor(new Date(row.timestamp).getTime() / 1000) as UTCTimestamp,
        value: Number(row.price),
      }));
  }, [history.data]);

  const summary = useMemo(() => {
    if (lineData.length === 0) return null;
    const first = lineData[0]!.value;
    const last = lineData[lineData.length - 1]!.value;
    const change = last - first;
    const pct = first !== 0 ? (change / first) * 100 : 0;
    const min = Math.min(...lineData.map((d) => d.value));
    const max = Math.max(...lineData.map((d) => d.value));
    return { first, last, change, pct, min, max };
  }, [lineData]);

  // Update markers
  useEffect(() => {
    if (!seriesRef.current || lineData.length === 0) return;
    const up = readVar("--color-up", "#4ea46a");
    const down = readVar("--color-down", "#c25450");
    const dim = readVar("--color-text-tertiary", "#6e6e78");
    const seriesMarkers: SeriesMarker<UTCTimestamp>[] = markers.map((m) => {
      const baseColor = m.direction === "up" ? up : m.direction === "down" ? down : dim;
      const color = m.status === "miss" ? dim : baseColor;
      const shape =
        m.status === "miss"
          ? "circle"
          : m.direction === "up"
            ? "arrowUp"
            : m.direction === "down"
              ? "arrowDown"
              : "circle";
      return {
        time: Math.floor(m.when.getTime() / 1000) as UTCTimestamp,
        position: m.direction === "down" ? "belowBar" : "aboveBar",
        color,
        shape,
        text:
          m.status === "hit"
            ? "✓"
            : m.status === "miss"
              ? "✗"
              : m.direction === "up"
                ? "↑"
                : m.direction === "down"
                  ? "↓"
                  : "•",
      };
    });
    seriesRef.current.setMarkers(seriesMarkers);
  }, [markers, lineData]);

  // Init chart once
  useEffect(() => {
    if (!containerRef.current) return;

    const text = readVar("--color-text-tertiary", "#6e6e78");
    const grid = readVar("--color-border-subtle", "#26262d");
    const up = readVar("--color-up", "#4ea46a");

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: "transparent" },
        textColor: text,
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 11,
      },
      grid: { vertLines: { color: grid }, horzLines: { color: grid } },
      timeScale: { borderColor: grid, timeVisible: true, secondsVisible: false, fixLeftEdge: true },
      rightPriceScale: { borderColor: grid, scaleMargins: { top: 0.15, bottom: 0.1 } },
      crosshair: { mode: 1 },
      autoSize: true,
      handleScroll: false,
      handleScale: false,
    });
    const area = chart.addAreaSeries({
      lineColor: up,
      topColor: `${up}33`,
      bottomColor: `${up}00`,
      lineWidth: 2,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      crosshairMarkerBackgroundColor: up,
      priceFormat: { type: "price", precision: 2, minMove: 0.01 },
    });
    chartRef.current = chart;
    seriesRef.current = area;

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData.size) {
        setHover(null);
        return;
      }
      const data = param.seriesData.get(area) as LineData<UTCTimestamp> | undefined;
      if (data) {
        setHover({ price: data.value, time: new Date(Number(data.time) * 1000) });
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Update tint based on trend
  useEffect(() => {
    if (!seriesRef.current || !summary) return;
    const up = readVar("--color-up", "#4ea46a");
    const down = readVar("--color-down", "#c25450");
    const accent = summary.change >= 0 ? up : down;
    seriesRef.current.applyOptions({
      lineColor: accent,
      topColor: `${accent}33`,
      bottomColor: `${accent}00`,
      crosshairMarkerBackgroundColor: accent,
    });
  }, [summary]);

  useEffect(() => {
    if (seriesRef.current && lineData.length > 0) {
      seriesRef.current.setData(lineData);
      chartRef.current?.timeScale().fitContent();
    }
  }, [lineData]);

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--color-text-tertiary)]">
            {hover
              ? hover.time.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
              : `${RANGE_LABEL[range]} · price history`}
          </p>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="font-mono-numbers text-3xl text-[var(--color-text-primary)]">
              {hover
                ? hover.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : summary
                  ? summary.last.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  : "—"}
            </span>
            {summary && !hover ? (
              <span
                className="font-mono-numbers text-sm"
                style={{ color: summary.change >= 0 ? "var(--color-up)" : "var(--color-down)" }}
              >
                {summary.change >= 0 ? "+" : ""}
                {summary.change.toFixed(2)} ({summary.pct >= 0 ? "+" : ""}
                {summary.pct.toFixed(2)}%)
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] p-0.5 text-[10px] uppercase tracking-wider">
          {(Object.keys(RANGE_DAYS) as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded px-2.5 py-1 transition-colors ${
                range === r
                  ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {RANGE_LABEL[r]}
            </button>
          ))}
        </div>
      </div>

      {history.isLoading ? (
        <div className="skeleton w-full rounded-xl" style={{ height }} />
      ) : lineData.length === 0 ? (
        <div
          className="flex w-full items-center justify-center rounded-xl border border-dashed border-[var(--color-border-subtle)] text-sm text-[var(--color-text-tertiary)]"
          style={{ height }}
        >
          No price history yet for {symbol}.
        </div>
      ) : (
        <div ref={containerRef} className="w-full" style={{ height }} />
      )}

      {summary ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border-subtle)] pt-3 text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">
          <span>
            Range:&nbsp;
            <span className="font-mono-numbers text-[var(--color-text-secondary)]">
              {summary.min.toFixed(2)} – {summary.max.toFixed(2)}
            </span>
          </span>
          <span>{markers.length > 0 ? `${markers.length} insight markers` : "No markers in window"}</span>
        </div>
      ) : null}
    </div>
  );
}
