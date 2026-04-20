"use client";
import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { InsightCard } from "@/components/insights/insight-card";
import type { Insight, InsightType } from "@/components/insights/insight-card";

const now = Date.now();
const d = (offsetMs: number) => new Date(now - offsetMs).toISOString();

const SAMPLE_INSIGHTS: Insight[] = [
  {
    id: "mb-1",
    type: "morning_briefing",
    title: "Morning Briefing — Risk-on tone as Asia rallies on China stimulus",
    summary:
      "Asian indices closed broadly higher overnight following fresh stimulus rhetoric from the PBOC. Treasuries firm with 10Y at 4.18%. Gold steady near all-time highs, dollar slightly softer. Key data: CPI at 8:30 ET, FOMC minutes at 14:00 ET.",
    bias: "bullish",
    generatedAt: d(1000 * 60 * 18),
    detail: {
      keyThemes: [
        "PBOC signals additional reserve ratio cuts to support credit growth and housing",
        "US 10Y yields rangebound at 4.18%; market pricing 2 Fed cuts by year-end",
        "Commodity complex broadly constructive — copper at 3-month high, Brent above $86",
        "Dollar index slipping ahead of CPI print; EM currencies bid",
      ],
      marketOutlook:
        "The combination of supportive central bank rhetoric in China and stable US rate expectations creates a favorable backdrop for risk assets into the session. Breadth in Asian markets was strong with advancers outpacing decliners 3:1. Watch the CPI print closely — a below-consensus reading could drive a significant risk-on move in equities and bonds.",
      watchlist: [
        { symbol: "SPY", note: "Testing resistance at 520; break opens 527" },
        { symbol: "GLD", note: "Holding above prior ATH support — constructive" },
        { symbol: "HG=F", note: "Copper breakout watch above $4.20" },
        { symbol: "DXY", note: "Dollar weakness accelerates below 104.20" },
      ],
      riskFactors: [
        "CPI upside surprise could reprice rate-cut expectations sharply higher",
        "FOMC minutes may signal fewer cuts than market expects",
        "China stimulus measures have disappointed in implementation before",
      ],
    },
  },
  {
    id: "imp-1",
    type: "impact",
    title: "Impact: NVDA Blackwell Ultra — AI silicon moat widens further",
    summary:
      "NVIDIA unveiled Blackwell Ultra at GTC, delivering 2.5x inference throughput over prior generation. Hyperscaler pre-orders through 2026 already committed. Likely positive for NVDA, AMD supply chain, TSM, ASML. Negative read-through for legacy datacenter incumbents.",
    bias: "bullish",
    generatedAt: d(1000 * 60 * 54),
    detail: {
      reasoning:
        "The Blackwell Ultra announcement reinforces NVIDIA's pricing power and extends demand visibility into 2026. Hyperscaler pre-commitments reduce near-term revenue risk and signal the AI infrastructure buildout remains in early innings. CUDA ecosystem lock-in continues to raise switching costs. AMD and Intel remain 2+ generations behind on inference performance metrics.",
      affectedAssets: [
        { symbol: "NVDA", direction: "up", note: "Direct beneficiary — extended demand runway through 2026" },
        { symbol: "TSM", direction: "up", note: "Primary foundry for Blackwell — capacity fully allocated" },
        { symbol: "ASML", direction: "up", note: "EUV tool demand grows proportionally with NVDA orders" },
        { symbol: "AMD", direction: "up", note: "Supply chain exposure; MI300X demand unaffected" },
        { symbol: "INTC", direction: "down", note: "Legacy datacenter gap vs. NVDA widens further" },
      ],
      expectedDirection: "up",
      confidence: 0.84,
      timeframe: "Medium-term (4–12 weeks)",
    },
  },
  {
    id: "wr-1",
    type: "weekly_report",
    title: "Weekly Sector Report — Energy underperforms; Tech extends lead",
    summary:
      "Energy was the weakest S&P 500 sector at -3.2% on softer crude. Technology added 2.1%, paced by semis and cloud infrastructure. Defensives saw mid-week inflows as breadth narrowed. Small-caps lagged large-caps by 1.8%.",
    bias: "neutral",
    generatedAt: d(1000 * 60 * 60 * 8),
    detail: {
      sectorPerformance: [
        { sector: "Technology", change: 2.1 },
        { sector: "Communication Svcs", change: 1.4 },
        { sector: "Consumer Disc.", change: 0.8 },
        { sector: "Financials", change: 0.3 },
        { sector: "Healthcare", change: -0.2 },
        { sector: "Industrials", change: -0.6 },
        { sector: "Utilities", change: -1.1 },
        { sector: "Real Estate", change: -1.8 },
        { sector: "Materials", change: -2.4 },
        { sector: "Energy", change: -3.2 },
      ],
      topPerformers: [
        { symbol: "NVDA", change: 6.8 },
        { symbol: "META", change: 4.2 },
        { symbol: "MSFT", change: 3.7 },
      ],
      bottomPerformers: [
        { symbol: "XOM", change: -4.1 },
        { symbol: "CVX", change: -3.8 },
        { symbol: "VLO", change: -5.2 },
      ],
      weeklyOutlook:
        "The rotation from cyclicals into technology growth continues. Energy faces structural headwinds from softer crude and OPEC+ supply uncertainty. Watch for any CPI-driven repricing that could interrupt the tech bid. Small-cap underperformance may reverse if rate expectations ease further.",
    },
  },
  {
    id: "mb-2",
    type: "morning_briefing",
    title: "Morning Briefing — Dollar strength caps overnight gains",
    summary:
      "European markets opened mixed as the dollar index rebounded to 104.8 following hawkish Fed commentary. Treasuries sold off; 10Y yields back at 4.28%. Oil flat. Watch EU PMI data at 9:00 CET and ISM Manufacturing at 10:00 ET.",
    bias: "neutral",
    generatedAt: d(1000 * 60 * 60 * 26),
    detail: {
      keyThemes: [
        "Fed's Waller signals patience — 'no rush' to cut as labor market stays firm",
        "Dollar index rebounds to 104.8; EM currencies under pressure",
        "Brent crude holding $85 support despite stronger dollar headwind",
        "European bank stocks bid on better-than-expected net interest income",
      ],
      marketOutlook:
        "The dollar rebound creates a mixed picture for risk assets. US large-cap tech may be insulated but exporters and multinationals face earnings translation headwinds. Emerging market equity ETFs likely see outflows. Fixed income in holding pattern ahead of ISM data.",
      watchlist: [
        { symbol: "DXY", note: "Break above 105 would signal further EM risk-off" },
        { symbol: "EEM", note: "EM ETF — watch for support at 200-day MA" },
        { symbol: "TLT", note: "Long bond back under pressure; 90 key support" },
        { symbol: "EUR/USD", note: "Testing 1.085 support; break targets 1.078" },
      ],
      riskFactors: [
        "ISM Manufacturing miss would add to growth concerns",
        "Further Fed hawkishness could trigger broad risk-off",
        "EU PMI prints near contraction threshold — sub-50 would weigh on euro",
      ],
    },
  },
  {
    id: "imp-2",
    type: "impact",
    title: "Impact: Tesla Q1 delivery miss — demand narrative under scrutiny",
    summary:
      "Tesla reported 386,810 Q1 deliveries vs. 430,000 consensus — a ~10% miss. Stock fell 8% pre-market. Key question: one-quarter production slip or structural demand softening? Europe and China trends will be closely examined in the earnings call.",
    bias: "bearish",
    generatedAt: d(1000 * 60 * 60 * 29),
    detail: {
      reasoning:
        "A miss of this magnitude cannot be attributed to production alone. Softening Europe volumes and aggressive China discounting suggest real demand erosion. Management must address unit economics on the lower-priced Model 3/Y mix. Consensus estimates will be marked down, and the EV sector broadly will face sympathy pressure. The key earnings call overhang is whether CEO commentary signals durable demand recovery or continued execution struggles.",
      affectedAssets: [
        { symbol: "TSLA", direction: "down", note: "10% consensus miss triggers estimate cuts; 5–8 PT reductions likely" },
        { symbol: "RIVN", direction: "down", note: "Sympathy selling expected across pure-play EV names" },
        { symbol: "LIT", direction: "down", note: "EV and battery ETF — sector-wide pressure" },
        { symbol: "DRIV", direction: "down", note: "EV/mobility ETF faces outflows on miss" },
        { symbol: "ALB", direction: "down", note: "Lithium demand narrative weakened by volume miss" },
      ],
      expectedDirection: "down",
      confidence: 0.79,
      timeframe: "Immediate to short-term (1–14 days)",
    },
  },
  {
    id: "wr-2",
    type: "weekly_report",
    title: "Weekly Sector Report — Broad rally as macro data calms recession fears",
    summary:
      "All 11 S&P 500 sectors posted positive returns for the week following better-than-expected jobless claims and soft-landing narrative. Financials and Industrials led; Real Estate saw strong mean-reversion. Equal-weight outperformed cap-weight for the first time in six weeks.",
    bias: "bullish",
    generatedAt: d(1000 * 60 * 60 * 52),
    detail: {
      sectorPerformance: [
        { sector: "Financials", change: 3.4 },
        { sector: "Industrials", change: 2.9 },
        { sector: "Real Estate", change: 2.7 },
        { sector: "Materials", change: 2.2 },
        { sector: "Consumer Disc.", change: 1.8 },
        { sector: "Technology", change: 1.5 },
        { sector: "Healthcare", change: 1.3 },
        { sector: "Energy", change: 1.1 },
        { sector: "Utilities", change: 0.9 },
        { sector: "Consumer Staples", change: 0.7 },
      ],
      topPerformers: [
        { symbol: "JPM", change: 5.1 },
        { symbol: "GS", change: 4.8 },
        { symbol: "CAT", change: 4.3 },
      ],
      bottomPerformers: [
        { symbol: "MRNA", change: -2.1 },
        { symbol: "BIIB", change: -1.8 },
        { symbol: "WBA", change: -3.4 },
      ],
      weeklyOutlook:
        "Broad participation is a constructive sign for the rally's durability. Financials beating on net interest income and Industrials recovering suggest the earnings season may deliver positive revisions across cyclicals. Watch for technical follow-through in small-caps and equal-weight if macro data continues to support the soft-landing base case.",
    },
  },
  {
    id: "imp-3",
    type: "impact",
    title: "Impact: Bitcoin breaks $71K — ETF inflow surge validates institutional demand",
    summary:
      "BTC cleared key $71,000 resistance on record single-day ETF inflows of $800M across IBIT and FBTC. Supply-demand math is compelling: ETF absorption at current pace exceeds daily miner issuance by ~8x. Structural tailwinds from post-halving dynamics add to the case.",
    bias: "bullish",
    generatedAt: d(1000 * 60 * 60 * 55),
    detail: {
      reasoning:
        "The $800M single-day ETF inflow is the most reliable institutional demand signal to date. At this absorption rate, structural supply pressure is building. Bitcoin's post-halving supply reduction combined with ETF-driven institutional demand creates a fundamentally different setup than previous cycle breakouts. Altcoin momentum typically lags BTC breakouts by 1–3 weeks.",
      affectedAssets: [
        { symbol: "BTC-USD", direction: "up", note: "Primary beneficiary — ATH test in view with strong inflow backing" },
        { symbol: "ETH-USD", direction: "up", note: "Historically follows BTC with 1–2 week lag" },
        { symbol: "MSTR", direction: "up", note: "Corporate BTC proxy with leveraged beta to spot" },
        { symbol: "COIN", direction: "up", note: "Exchange volumes increase with price discovery" },
        { symbol: "IBIT", direction: "up", note: "BlackRock BTC ETF — record inflows confirm demand" },
      ],
      expectedDirection: "up",
      confidence: 0.76,
      timeframe: "Short-term (1–3 weeks)",
    },
  },
  {
    id: "mb-3",
    type: "morning_briefing",
    title: "Morning Briefing — Quiet session ahead; gold holding all-time highs",
    summary:
      "Light macro calendar today. US equity futures flat. Gold consolidating above $2,480 record. Crude nudging lower on inventory build. Key event: Fed's Daly speaking at 13:30 ET. Week closes with non-farm payrolls Friday.",
    bias: "neutral",
    generatedAt: d(1000 * 60 * 60 * 76),
    detail: {
      keyThemes: [
        "Gold consolidating above $2,480 — multiple concurrent drivers supporting the hold",
        "Oil inventory build of 4.2M barrels weighs on crude despite geopolitical bid",
        "Equity put/call ratio at lowest level since November — complacency risk rising",
        "Investment-grade credit spreads near cycle tights; high-yield still healthy",
      ],
      marketOutlook:
        "A light calendar creates conditions for range-bound trading in equities. The gold hold above prior ATH is constructive for precious metals broadly. Watch the put/call ratio — low complacency readings historically precede volatility events within 2–4 weeks. Friday's NFP will be the week's defining macro print.",
      watchlist: [
        { symbol: "GC=F", note: "Gold — consolidation above $2,480 ATH is constructive" },
        { symbol: "VIX", note: "Complacency watch — any spike above 16 is significant" },
        { symbol: "HYG", note: "High-yield spreads tightening — risk appetite indicator" },
        { symbol: "SLV", note: "Silver — lagging gold; possible catch-up candidate" },
      ],
      riskFactors: [
        "Low VIX/put-call complacency reading historically precedes volatility events",
        "NFP Friday — any significant miss would alter the soft-landing narrative",
        "Geopolitical escalation risk elevated — Middle East situation fluid",
      ],
    },
  },
];

type FilterType = "all" | InsightType;

const filterTabs: { value: FilterType; label: string; count?: number }[] = [
  { value: "all", label: "All" },
  { value: "morning_briefing", label: "Morning Briefings" },
  { value: "impact", label: "Impact Reports" },
  { value: "weekly_report", label: "Weekly Reports" },
];

function getDateBucket(isoDate: string): "today" | "yesterday" | "earlier" {
  const d = new Date(isoDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  d.setHours(0, 0, 0, 0);

  if (d.getTime() === today.getTime()) return "today";
  if (d.getTime() === yesterday.getTime()) return "yesterday";
  return "earlier";
}

const bucketLabel: Record<"today" | "yesterday" | "earlier", string> = {
  today: "Today",
  yesterday: "Yesterday",
  earlier: "Earlier",
};

export default function InsightsPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  const filtered = useMemo(
    () =>
      activeFilter === "all"
        ? SAMPLE_INSIGHTS
        : SAMPLE_INSIGHTS.filter((i) => i.type === activeFilter),
    [activeFilter],
  );

  const grouped = useMemo(() => {
    const buckets: Record<"today" | "yesterday" | "earlier", Insight[]> = {
      today: [],
      yesterday: [],
      earlier: [],
    };
    for (const insight of filtered) {
      buckets[getDateBucket(insight.generatedAt)].push(insight);
    }
    return buckets;
  }, [filtered]);

  const filterCounts = useMemo(() => {
    const counts: Record<FilterType, number> = {
      all: SAMPLE_INSIGHTS.length,
      morning_briefing: 0,
      impact: 0,
      weekly_report: 0,
    };
    for (const i of SAMPLE_INSIGHTS) counts[i.type]++;
    return counts;
  }, []);

  const bucketOrder = ["today", "yesterday", "earlier"] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Sparkles className="text-accent h-5 w-5" />
            <h1 className="text-xl font-semibold tracking-tight">AI Insights</h1>
          </div>
          <p className="text-muted mt-1 text-sm">
            AI-generated market analysis, briefings, and sector reports.
          </p>
        </div>
      </div>

      <div className="bg-card border-border flex items-center gap-1 rounded-lg border p-1">
        {filterTabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveFilter(tab.value)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeFilter === tab.value
                ? "bg-accent-muted text-accent"
                : "text-muted hover:text-foreground hover:bg-card-hover",
            )}
          >
            {tab.label}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                activeFilter === tab.value
                  ? "bg-accent/20 text-accent"
                  : "bg-card-hover text-muted",
              )}
            >
              {filterCounts[tab.value]}
            </span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="border-border bg-card flex flex-col items-center justify-center rounded-lg border py-16">
          <Sparkles className="text-muted mb-3 h-8 w-8 opacity-30" />
          <p className="text-muted text-sm">No insights match the current filter.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {bucketOrder.map((bucket) => {
            const items = grouped[bucket];
            if (items.length === 0) return null;
            return (
              <section key={bucket}>
                <div className="mb-3 flex items-center gap-3">
                  <span className="text-muted text-xs font-medium uppercase tracking-wider">
                    {bucketLabel[bucket]}
                  </span>
                  <div className="bg-border h-px flex-1" />
                </div>
                <div className="space-y-3">
                  {items.map((insight) => (
                    <InsightCard key={insight.id} insight={insight} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
