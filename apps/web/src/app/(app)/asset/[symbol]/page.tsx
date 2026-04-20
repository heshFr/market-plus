"use client";
import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  createChart,
  type IChartApi,
  type CandlestickData,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  TrendingUp,
  TrendingDown,
  Bell,
  BarChart3,
  Clock,
  ChevronUp,
  ChevronDown,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, formatPercent, formatLargeNumber, priceChangeColor } from "@/lib/format";
import { SentimentBadge } from "@/components/news/sentiment-badge";
import { AssetChip } from "@/components/shared/asset-chip";
import type { AssetType } from "@marketpulse/shared";
import type { SentimentLabel } from "@marketpulse/shared";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface AssetMeta {
  name: string;
  type: AssetType;
  price: number;
  changePct: number;
  changeAbs: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  marketCap: number | null;
  high52w: number;
  low52w: number;
  peRatio: number | null;
  sector?: string;
  exchange?: string;
}

interface NewsItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  sentiment: SentimentLabel;
  sentimentScore: number;
  url: string;
}

interface SimilarAsset {
  symbol: string;
  name: string;
  type: AssetType;
  price: number;
  changePct: number;
}

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------

const ASSET_DATA: Record<string, AssetMeta> = {
  AAPL: {
    name: "Apple Inc.",
    type: "stock",
    price: 242.35,
    changePct: 1.23,
    changeAbs: 2.94,
    open: 239.41,
    high: 243.02,
    low: 238.85,
    volume: 52_340_000,
    marketCap: 3_720_000_000_000,
    high52w: 260.1,
    low52w: 164.08,
    peRatio: 38.4,
    sector: "Technology",
    exchange: "NASDAQ",
  },
  "BTC-USD": {
    name: "Bitcoin",
    type: "crypto",
    price: 98_450.0,
    changePct: 2.45,
    changeAbs: 2358.5,
    open: 96_091.5,
    high: 99_120.0,
    low: 95_640.0,
    volume: 28_900_000_000,
    marketCap: 1_940_000_000_000,
    high52w: 108_364.0,
    low52w: 38_555.0,
    peRatio: null,
    exchange: "Crypto",
  },
  "ETH-USD": {
    name: "Ethereum",
    type: "crypto",
    price: 3_748.2,
    changePct: 1.87,
    changeAbs: 68.8,
    open: 3_679.4,
    high: 3_792.0,
    low: 3_661.0,
    volume: 14_200_000_000,
    marketCap: 450_000_000_000,
    high52w: 4_868.0,
    low52w: 1_520.0,
    peRatio: null,
    exchange: "Crypto",
  },
  TSLA: {
    name: "Tesla Inc.",
    type: "stock",
    price: 186.92,
    changePct: -2.14,
    changeAbs: -4.08,
    open: 190.98,
    high: 191.65,
    low: 185.4,
    volume: 88_600_000,
    marketCap: 596_000_000_000,
    high52w: 278.98,
    low52w: 138.8,
    peRatio: 62.1,
    sector: "Consumer Discretionary",
    exchange: "NASDAQ",
  },
  NVDA: {
    name: "NVIDIA Corporation",
    type: "stock",
    price: 875.4,
    changePct: 3.12,
    changeAbs: 26.5,
    open: 848.9,
    high: 882.0,
    low: 845.6,
    volume: 34_100_000,
    marketCap: 2_160_000_000_000,
    high52w: 974.0,
    low52w: 373.97,
    peRatio: 73.8,
    sector: "Technology",
    exchange: "NASDAQ",
  },
  MSFT: {
    name: "Microsoft Corporation",
    type: "stock",
    price: 415.32,
    changePct: 0.88,
    changeAbs: 3.62,
    open: 411.7,
    high: 417.1,
    low: 410.85,
    volume: 18_200_000,
    marketCap: 3_090_000_000_000,
    high52w: 468.35,
    low52w: 310.18,
    peRatio: 36.2,
    sector: "Technology",
    exchange: "NASDAQ",
  },
  "EUR/USD": {
    name: "Euro / US Dollar",
    type: "forex",
    price: 1.0924,
    changePct: 0.31,
    changeAbs: 0.0034,
    open: 1.089,
    high: 1.0951,
    low: 1.0876,
    volume: 0,
    marketCap: null,
    high52w: 1.1275,
    low52w: 1.0448,
    peRatio: null,
    exchange: "FX",
  },
  "GC=F": {
    name: "Gold Futures",
    type: "commodity",
    price: 2_487.3,
    changePct: 0.72,
    changeAbs: 17.8,
    open: 2_469.5,
    high: 2_496.0,
    low: 2_462.1,
    volume: 142_000,
    marketCap: null,
    high52w: 2_531.6,
    low52w: 1_812.5,
    peRatio: null,
    exchange: "COMEX",
  },
};

const FALLBACK_ASSET: AssetMeta = {
  name: "Unknown Asset",
  type: "stock",
  price: 100.0,
  changePct: 0,
  changeAbs: 0,
  open: 100.0,
  high: 100.0,
  low: 100.0,
  volume: 0,
  marketCap: null,
  high52w: 100.0,
  low52w: 100.0,
  peRatio: null,
};

const NEWS_BY_SYMBOL: Record<string, NewsItem[]> = {
  AAPL: [
    {
      id: "a1",
      title: "Apple to shift more iPhone manufacturing to India as US-China tariff risks grow",
      source: "The Information",
      publishedAt: new Date(Date.now() - 1000 * 60 * 310).toISOString(),
      sentiment: "neutral",
      sentimentScore: 0.08,
      url: "#",
    },
    {
      id: "a2",
      title: "Apple Vision Pro developer adoption accelerates ahead of next hardware revision",
      source: "Bloomberg",
      publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
      sentiment: "bullish",
      sentimentScore: 0.61,
      url: "#",
    },
    {
      id: "a3",
      title: "Analysts raise Apple price targets on services revenue outperformance",
      source: "Reuters",
      publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
      sentiment: "bullish",
      sentimentScore: 0.74,
      url: "#",
    },
  ],
  "BTC-USD": [
    {
      id: "b1",
      title: "Bitcoin reclaims $98K resistance amid spot ETF inflow surge topping $800M in a day",
      source: "CoinDesk",
      publishedAt: new Date(Date.now() - 1000 * 60 * 130).toISOString(),
      sentiment: "bullish",
      sentimentScore: 0.75,
      url: "#",
    },
    {
      id: "b2",
      title: "BlackRock IBIT sees record weekly inflows as institutional adoption broadens",
      source: "Bloomberg",
      publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString(),
      sentiment: "bullish",
      sentimentScore: 0.82,
      url: "#",
    },
    {
      id: "b3",
      title: "On-chain data shows long-term holders reducing exposure near all-time highs",
      source: "Glassnode",
      publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString(),
      sentiment: "neutral",
      sentimentScore: -0.12,
      url: "#",
    },
  ],
  TSLA: [
    {
      id: "t1",
      title: "Tesla Q1 deliveries miss by wide margin; stock falls 8% pre-market",
      source: "CNBC",
      publishedAt: new Date(Date.now() - 1000 * 60 * 540).toISOString(),
      sentiment: "bearish",
      sentimentScore: -0.78,
      url: "#",
    },
    {
      id: "t2",
      title: "Tesla Cybertruck production ramp faces new quality control challenges",
      source: "Reuters",
      publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 11).toISOString(),
      sentiment: "bearish",
      sentimentScore: -0.55,
      url: "#",
    },
    {
      id: "t3",
      title: "Elon Musk reaffirms Robotaxi launch timeline for Q3 2025",
      source: "WSJ",
      publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
      sentiment: "bullish",
      sentimentScore: 0.48,
      url: "#",
    },
  ],
};

const SIMILAR_BY_TYPE: Record<AssetType, SimilarAsset[]> = {
  stock: [
    { symbol: "MSFT", name: "Microsoft", type: "stock", price: 415.32, changePct: 0.88 },
    { symbol: "NVDA", name: "NVIDIA", type: "stock", price: 875.4, changePct: 3.12 },
    { symbol: "GOOGL", name: "Alphabet", type: "stock", price: 171.95, changePct: -0.42 },
    { symbol: "AMZN", name: "Amazon", type: "stock", price: 192.4, changePct: 1.05 },
  ],
  crypto: [
    { symbol: "ETH-USD", name: "Ethereum", type: "crypto", price: 3748.2, changePct: 1.87 },
    { symbol: "SOL-USD", name: "Solana", type: "crypto", price: 178.45, changePct: -0.93 },
    { symbol: "BNB-USD", name: "BNB", type: "crypto", price: 598.1, changePct: 0.64 },
    { symbol: "XRP-USD", name: "XRP", type: "crypto", price: 0.5812, changePct: 2.31 },
  ],
  forex: [
    { symbol: "GBP/USD", name: "GBP/USD", type: "forex", price: 1.2685, changePct: 0.18 },
    { symbol: "USD/JPY", name: "USD/JPY", type: "forex", price: 156.42, changePct: -0.22 },
    { symbol: "USD/CHF", name: "USD/CHF", type: "forex", price: 0.9041, changePct: 0.09 },
  ],
  commodity: [
    { symbol: "SI=F", name: "Silver Futures", type: "commodity", price: 29.84, changePct: 1.12 },
    { symbol: "CL=F", name: "Crude Oil", type: "commodity", price: 78.25, changePct: -1.4 },
    { symbol: "NG=F", name: "Natural Gas", type: "commodity", price: 2.44, changePct: 0.83 },
  ],
  index: [
    { symbol: "^IXIC", name: "NASDAQ", type: "index", price: 18_240.0, changePct: 0.6 },
    { symbol: "^DJI", name: "Dow Jones", type: "index", price: 39_800.0, changePct: 0.22 },
    { symbol: "^RUT", name: "Russell 2000", type: "index", price: 2_094.5, changePct: -0.38 },
  ],
};

// ---------------------------------------------------------------------------
// Candle generation helpers
// ---------------------------------------------------------------------------

function generateCandles(
  count: number,
  base: number,
  intervalSecs: number,
): CandlestickData<UTCTimestamp>[] {
  const out: CandlestickData<UTCTimestamp>[] = [];
  let last = base;
  const now = Math.floor(Date.now() / 1000);
  for (let i = count; i > 0; i--) {
    const volatility = base * 0.003;
    const drift = (Math.random() - 0.48) * volatility;
    const open = last;
    const close = Math.max(0.01, open + drift);
    const high = Math.max(open, close) + Math.random() * volatility * 0.5;
    const low = Math.min(open, close) - Math.random() * volatility * 0.5;
    out.push({ time: (now - i * intervalSecs) as UTCTimestamp, open, high, low, close });
    last = close;
  }
  return out;
}

const INTERVAL_CONFIGS = {
  "1m": { count: 120, secs: 60 },
  "5m": { count: 120, secs: 300 },
  "15m": { count: 120, secs: 900 },
  "1h": { count: 120, secs: 3600 },
  "4h": { count: 90, secs: 14400 },
  "1d": { count: 90, secs: 86400 },
} as const;

type Interval = keyof typeof INTERVAL_CONFIGS;
const INTERVALS = Object.keys(INTERVAL_CONFIGS) as Interval[];

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CandlestickChart({ symbol, base }: { symbol: string; base: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [activeInterval, setActiveInterval] = useState<Interval>("1h");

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
      timeScale: { borderColor: "#1e1e2e", timeVisible: true },
      rightPriceScale: { borderColor: "#1e1e2e" },
      crosshair: { mode: 1 },
      autoSize: true,
    });

    const series = chart.addCandlestickSeries({
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderUpColor: "#22c55e",
      borderDownColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    });

    const cfg = INTERVAL_CONFIGS[activeInterval];
    series.setData(generateCandles(cfg.count, base, cfg.secs));
    chart.timeScale().fitContent();

    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [activeInterval, symbol, base]);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-muted text-xs">demo data</span>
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

function SentimentTimelineChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const sentimentPoints = Array.from({ length: 7 }, (_, i) => {
    const now = Math.floor(Date.now() / 1000);
    return {
      time: (now - (6 - i) * 86400) as UTCTimestamp,
      value: 0.3 + Math.random() * 0.5 * (Math.random() > 0.4 ? 1 : -1),
    };
  });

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
      timeScale: { borderColor: "#1e1e2e", timeVisible: false },
      rightPriceScale: { borderColor: "#1e1e2e" },
      crosshair: { mode: 1 },
      autoSize: true,
    });

    const series = chart.addLineSeries({
      color: "#6366f1",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
    });

    series.setData(sentimentPoints);
    chart.timeScale().fitContent();
    chartRef.current = chart;

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  // sentimentPoints is stable within a single render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-[11px] uppercase tracking-wide">{label}</span>
      <span className="font-mono-numbers text-sm font-medium">{value}</span>
    </div>
  );
}

function NewsCard({ item }: { item: NewsItem }) {
  const ago = (() => {
    const diffMs = Date.now() - new Date(item.publishedAt).getTime();
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    if (mins < 60) return `${mins}m ago`;
    return `${hrs}h ago`;
  })();

  return (
    <a
      href={item.url}
      className="bg-card border-border hover:bg-card-hover flex flex-col gap-2 rounded-lg border p-4 transition-colors"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm leading-snug font-medium">{item.title}</p>
        <ExternalLink className="text-muted mt-0.5 h-3.5 w-3.5 shrink-0" />
      </div>
      <div className="flex items-center gap-2">
        <SentimentBadge
          sentiment={item.sentiment}
          score={Math.abs(item.sentimentScore)}
          size="sm"
        />
        <span className="text-muted text-xs">{item.source}</span>
        <span className="text-muted ml-auto flex items-center gap-1 text-xs">
          <Clock className="h-3 w-3" />
          {ago}
        </span>
      </div>
    </a>
  );
}

function SimilarAssetCard({ asset, currentSymbol }: { asset: SimilarAsset; currentSymbol: string }) {
  const isPos = asset.changePct >= 0;
  if (asset.symbol === currentSymbol) return null;
  return (
    <Link
      href={`/asset/${encodeURIComponent(asset.symbol)}`}
      className="bg-card border-border hover:bg-card-hover flex flex-col gap-2 rounded-lg border p-4 transition-colors"
    >
      <div className="flex items-center justify-between">
        <AssetChip symbol={asset.symbol} type={asset.type} />
        <span
          className={cn(
            "flex items-center gap-0.5 text-xs font-medium",
            isPos ? "text-success" : "text-danger",
          )}
        >
          {isPos ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {formatPercent(asset.changePct)}
        </span>
      </div>
      <p className="text-muted truncate text-xs">{asset.name}</p>
      <span className="font-mono-numbers text-sm font-semibold">
        ${formatPrice(asset.price, asset.price < 10 ? 4 : 2)}
      </span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Price Alert Card
// ---------------------------------------------------------------------------

function PriceAlertCard({ symbol, currentPrice }: { symbol: string; currentPrice: number }) {
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [targetPrice, setTargetPrice] = useState("");
  const [created, setCreated] = useState(false);

  function handleCreate() {
    if (!targetPrice) return;
    setCreated(true);
    setTimeout(() => setCreated(false), 3000);
    setTargetPrice("");
  }

  return (
    <div className="bg-card border-border rounded-lg border p-5">
      <div className="mb-4 flex items-center gap-2">
        <Bell className="text-accent h-4 w-4" />
        <h3 className="text-sm font-semibold">Price Alert</h3>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setDirection("above")}
            className={cn(
              "flex-1 rounded-md py-2 text-xs font-medium transition-colors",
              direction === "above"
                ? "bg-success/15 text-success"
                : "bg-accent-muted text-muted hover:text-foreground",
            )}
          >
            Above
          </button>
          <button
            type="button"
            onClick={() => setDirection("below")}
            className={cn(
              "flex-1 rounded-md py-2 text-xs font-medium transition-colors",
              direction === "below"
                ? "bg-danger/15 text-danger"
                : "bg-accent-muted text-muted hover:text-foreground",
            )}
          >
            Below
          </button>
        </div>

        <div className="relative">
          <span className="text-muted absolute top-1/2 left-3 -translate-y-1/2 text-sm">$</span>
          <input
            type="number"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder={formatPrice(currentPrice, currentPrice < 10 ? 4 : 2)}
            className="bg-background border-border focus:border-accent w-full rounded-md border py-2 pr-3 pl-7 font-mono text-sm outline-none transition-colors placeholder:opacity-40"
          />
        </div>

        <p className="text-muted text-[11px]">
          Current price:{" "}
          <span className="font-mono-numbers font-medium">
            ${formatPrice(currentPrice, currentPrice < 10 ? 4 : 2)}
          </span>
        </p>

        <button
          type="button"
          onClick={handleCreate}
          className={cn(
            "w-full rounded-md py-2 text-sm font-medium transition-all",
            created
              ? "bg-success/20 text-success"
              : "bg-accent text-background hover:opacity-90",
          )}
        >
          {created ? "Alert created!" : `Notify me when ${symbol} goes ${direction}`}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function AssetDetailPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = use(params);
  const decodedSymbol = decodeURIComponent(symbol).toUpperCase();
  const asset = ASSET_DATA[decodedSymbol] ?? { ...FALLBACK_ASSET, name: decodedSymbol };
  const isPositive = asset.changePct >= 0;

  const FALLBACK_NEWS = NEWS_BY_SYMBOL.AAPL ?? [];
  const news = NEWS_BY_SYMBOL[decodedSymbol] ?? FALLBACK_NEWS;
  const similar = (SIMILAR_BY_TYPE[asset.type] ?? SIMILAR_BY_TYPE.stock).filter(
    (a) => a.symbol !== decodedSymbol,
  ).slice(0, 4);

  const priceDecimals = asset.price < 10 ? 4 : 2;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Header */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-card border-border rounded-xl border p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5">
              <AssetChip symbol={decodedSymbol} type={asset.type} />
              {asset.exchange && (
                <span className="text-muted text-xs">{asset.exchange}</span>
              )}
              {asset.sector && (
                <span className="text-muted text-xs">{asset.sector}</span>
              )}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{asset.name}</h1>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span className="font-mono-numbers text-4xl font-bold tracking-tight">
                ${formatPrice(asset.price, priceDecimals)}
              </span>
              <span
                className={cn(
                  "font-mono-numbers flex items-center gap-1 text-lg font-semibold",
                  isPositive ? "text-success" : "text-danger",
                )}
              >
                {isPositive ? (
                  <TrendingUp className="h-5 w-5" />
                ) : (
                  <TrendingDown className="h-5 w-5" />
                )}
                {isPositive ? "+" : ""}
                {formatPrice(asset.changeAbs, priceDecimals)}{" "}
                ({formatPercent(asset.changePct)})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-muted text-xs">Today</div>
            <div className="flex items-center gap-1">
              <span className="text-muted text-xs">L</span>
              <span className="font-mono-numbers text-xs">
                ${formatPrice(asset.low, priceDecimals)}
              </span>
              <span className="text-muted mx-1">—</span>
              <span className="text-muted text-xs">H</span>
              <span className="font-mono-numbers text-xs">
                ${formatPrice(asset.high, priceDecimals)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Two-column layout */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left column */}
        <div className="flex flex-col gap-6">
          {/* Candlestick chart */}
          <div className="bg-card border-border rounded-xl border p-5">
            <div className="mb-3 flex items-center gap-2">
              <BarChart3 className="text-accent h-4 w-4" />
              <h2 className="text-sm font-semibold">Price Chart</h2>
            </div>
            <div className="h-[380px]">
              <CandlestickChart symbol={decodedSymbol} base={asset.price} />
            </div>
          </div>

          {/* Key stats */}
          <div className="bg-card border-border rounded-xl border p-5">
            <h2 className="mb-4 text-sm font-semibold">Key Statistics</h2>
            <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
              <StatCell label="Open" value={`$${formatPrice(asset.open, priceDecimals)}`} />
              <StatCell label="Day High" value={`$${formatPrice(asset.high, priceDecimals)}`} />
              <StatCell label="Day Low" value={`$${formatPrice(asset.low, priceDecimals)}`} />
              <StatCell label="Volume" value={formatLargeNumber(asset.volume)} />
              <StatCell
                label="Market Cap"
                value={asset.marketCap ? `$${formatLargeNumber(asset.marketCap)}` : "—"}
              />
              <StatCell label="52W High" value={`$${formatPrice(asset.high52w, priceDecimals)}`} />
              <StatCell label="52W Low" value={`$${formatPrice(asset.low52w, priceDecimals)}`} />
              <StatCell
                label="P/E Ratio"
                value={asset.peRatio !== null ? asset.peRatio.toFixed(1) : "—"}
              />
            </div>
          </div>

          {/* Sentiment timeline */}
          <div className="bg-card border-border rounded-xl border p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Sentiment (7 days)</h2>
              <span className="text-muted text-xs">AI-derived score</span>
            </div>
            <div className="h-[160px]">
              <SentimentTimelineChart />
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-6">
          {/* Related news */}
          <div className="bg-card border-border rounded-xl border p-5">
            <h2 className="mb-4 text-sm font-semibold">Related News</h2>
            <div className="flex flex-col gap-3">
              {news.map((item) => (
                <NewsCard key={item.id} item={item} />
              ))}
            </div>
          </div>

          {/* Price alert */}
          <PriceAlertCard symbol={decodedSymbol} currentPrice={asset.price} />

          {/* Similar assets */}
          <div>
            <h2 className="mb-3 text-sm font-semibold">Similar Assets</h2>
            <div className="grid grid-cols-2 gap-3">
              {similar.map((a) => (
                <SimilarAssetCard key={a.symbol} asset={a} currentSymbol={decodedSymbol} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
