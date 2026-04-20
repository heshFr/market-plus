"use client";
import { useMemo, useState } from "react";
import { Newspaper } from "lucide-react";
import { NewsCard } from "@/components/news/news-card";
import { NewsFilterBar } from "@/components/news/news-filter-bar";
import type { SentimentFilter, AssetTypeFilter } from "@/components/news/news-filter-bar";
import type { NewsItem } from "@/components/news/news-card";

const SAMPLE_NEWS: NewsItem[] = [
  {
    id: "1",
    title: "Fed signals patient stance as inflation cools further toward 2% target",
    summary:
      "Federal Reserve officials indicated they are in no rush to adjust interest rates, citing continued progress on inflation while remaining vigilant about labor market conditions.",
    source: "Reuters",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.62,
    assets: [
      { symbol: "^GSPC", type: "index" },
      { symbol: "^IXIC", type: "index" },
    ],
    aiAnalysis: {
      summary:
        "The Fed's patient posture removes near-term rate-hike risk, historically a tailwind for equities. Equity indices are likely to see a relief rally, particularly in rate-sensitive growth sectors. Bond yields should retreat modestly, easing pressure on long-duration assets.",
      impactScore: 0.72,
      timeframe: "short-term",
      keyPoints: [
        "Reduced probability of near-term rate hike supports P/E expansion in equities",
        "Tech and growth sectors historically outperform when rate risk recedes",
        "Dollar may weaken slightly, benefiting multinationals with overseas revenue",
      ],
      riskLevel: "low",
    },
  },
  {
    id: "2",
    title: "NVIDIA unveils next-gen Blackwell Ultra chips — demand outlook described as 'insane'",
    summary:
      "NVIDIA CEO Jensen Huang revealed the Blackwell Ultra architecture at GTC, promising 2.5x inference throughput. Cloud hyperscalers have already placed substantial orders through 2026.",
    source: "Bloomberg",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 38).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.88,
    assets: [{ symbol: "NVDA", type: "stock" }],
    aiAnalysis: {
      summary:
        "NVIDIA continues to widen its moat in AI silicon. The Blackwell Ultra announcement reinforces the company's pricing power and demand visibility into 2026. Competitive responses from AMD and Intel remain at least two generations behind on key inference metrics.",
      impactScore: 0.88,
      timeframe: "medium-term",
      keyPoints: [
        "2.5x inference uplift accelerates AI deployment economics for hyperscalers",
        "Pre-committed orders reduce near-term revenue uncertainty",
        "CUDA ecosystem lock-in raises switching costs for enterprise customers",
      ],
      riskLevel: "low",
    },
  },
  {
    id: "3",
    title: "Crude oil slides 3.4% as OPEC+ unexpectedly delays production cut rollbacks",
    summary:
      "Oil markets sold off sharply after OPEC+ ministers agreed to postpone the planned reversal of voluntary production cuts, signaling internal disagreement and weaker demand projections.",
    source: "WSJ",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 92).toISOString(),
    sentiment: "bearish",
    sentimentScore: -0.61,
    assets: [
      { symbol: "CL=F", type: "commodity" },
      { symbol: "XOM", type: "stock" },
    ],
    aiAnalysis: {
      summary:
        "The delay signals disagreement within OPEC+ and is interpreted by the market as bearish — either demand is weaker than reported or supply discipline is fraying. Energy equities face near-term headwinds as analyst models reset to lower commodity price assumptions.",
      impactScore: 0.65,
      timeframe: "short-term",
      keyPoints: [
        "Brent and WTI technical supports around $78–$80 are now key to watch",
        "Energy sector ETFs (XLE, VDE) likely to see selling pressure",
        "Airlines and transport stocks may benefit from lower fuel costs",
      ],
      riskLevel: "medium",
    },
  },
  {
    id: "4",
    title: "Bitcoin reclaims $71K resistance amid spot ETF inflow surge topping $800M in a day",
    summary:
      "BTC broke above the key $71,000 level as BlackRock's IBIT and Fidelity's FBTC recorded their highest single-day inflows since launch, with institutional demand showing no signs of abating.",
    source: "CoinDesk",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 130).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.75,
    assets: [
      { symbol: "BTC-USD", type: "crypto" },
      { symbol: "ETH-USD", type: "crypto" },
    ],
    aiAnalysis: {
      summary:
        "The ETF inflow data is the most reliable on-chain signal for sustained institutional demand. At $800M single-day, this pace well exceeds Bitcoin's daily issuance, creating structural supply pressure. A move to all-time highs is supported by the macro backdrop.",
      impactScore: 0.8,
      timeframe: "short-term",
      keyPoints: [
        "ETF inflows at current pace outstrip miner sell pressure by ~8x",
        "Altcoins typically lag BTC breakouts by 1–2 weeks before momentum rotates",
        "Options market shows significant call buying above $75K expiring in 30 days",
      ],
      riskLevel: "medium",
    },
  },
  {
    id: "5",
    title: "European banks face renewed scrutiny over commercial real estate exposure",
    summary:
      "The ECB published a stress-test addendum focusing on CRE loan books, with several German and Austrian lenders flagged for elevated concentration risk in office and retail segments.",
    source: "FT",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 220).toISOString(),
    sentiment: "bearish",
    sentimentScore: -0.48,
    assets: [
      { symbol: "^FTSE", type: "index" },
      { symbol: "^STOXX", type: "index" },
    ],
    aiAnalysis: {
      summary:
        "CRE stress remains a slow-moving systemic risk for European financials. While an acute crisis is unlikely near-term, ongoing write-downs will suppress ROE for affected lenders through 2025. European bank sector ETFs may underperform the broader index.",
      impactScore: 0.52,
      timeframe: "medium-term",
      keyPoints: [
        "ECB stress framework likely to trigger capital buffer requirements for flagged banks",
        "Dividend distributions from affected institutions may be curtailed",
        "Contagion risk to broader euro area financial stability is rated low to moderate",
      ],
      riskLevel: "medium",
    },
  },
  {
    id: "6",
    title: "Apple to shift more iPhone manufacturing to India as US-China tariff risks grow",
    summary:
      "Reports indicate Apple accelerated conversations with Foxconn and Tata Electronics to double India-based iPhone output by 2026 as supply chain diversification intensifies.",
    source: "The Information",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 310).toISOString(),
    sentiment: "neutral",
    sentimentScore: 0.08,
    assets: [{ symbol: "AAPL", type: "stock" }],
    aiAnalysis: {
      summary:
        "The India pivot is strategically sound but execution risk remains high given infrastructure and logistics maturity in Indian manufacturing. Near-term costs will rise before margins recover. The market has partially priced this in but supply chain complexity may surprise.",
      impactScore: 0.4,
      timeframe: "medium-term",
      keyPoints: [
        "Transition costs estimated at $1.5–$2B over 24 months based on industry benchmarks",
        "India capacity cannot fully substitute China capacity before 2027 at the earliest",
        "Tariff hedge value depends entirely on trade policy trajectory",
      ],
      riskLevel: "medium",
    },
  },
  {
    id: "7",
    title: "EUR/USD hits 6-week high after Eurozone PMI data beats expectations",
    summary:
      "The composite PMI for the euro area printed at 51.4, above the 49.8 consensus, signaling the first expansion in manufacturing activity in over a year and pushing the euro to 1.095.",
    source: "ForexFactory",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.55,
    assets: [
      { symbol: "EUR/USD", type: "forex" },
      { symbol: "EUR/GBP", type: "forex" },
    ],
    aiAnalysis: {
      summary:
        "A PMI beat of this magnitude, particularly with manufacturing turning positive, gives the ECB room to delay rate cuts and narrows the divergence with the Fed's current posture. EUR/USD technical structure now favors a test of the 1.10 handle.",
      impactScore: 0.6,
      timeframe: "short-term",
      keyPoints: [
        "PMI-driven EUR strength tends to persist for 5–10 trading sessions on average",
        "Watch ECB speakers for confirmation of hawkish repricing in rate expectations",
        "Export-heavy DAX constituents may face headwinds from stronger euro",
      ],
      riskLevel: "low",
    },
  },
  {
    id: "8",
    title: "Tesla Q1 deliveries miss by wide margin; stock falls 8% pre-market",
    summary:
      "Tesla reported 386,810 deliveries for Q1 2025, meaningfully below the 430,000 analyst consensus, citing production ramp challenges at Gigafactory Texas and softening demand in Europe.",
    source: "CNBC",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 540).toISOString(),
    sentiment: "bearish",
    sentimentScore: -0.78,
    assets: [{ symbol: "TSLA", type: "stock" }],
    aiAnalysis: {
      summary:
        "A miss of this size (~10% below consensus) is significant and will likely prompt analyst estimate revisions. The key question is whether this is a one-quarter slip or indicative of a structural demand problem. Management commentary on China pricing and order intake will be closely scrutinized.",
      impactScore: 0.82,
      timeframe: "immediate",
      keyPoints: [
        "Expect 5–8 analyst price target cuts in the next 48 hours",
        "EV sector ETFs (LIT, DRIV) may see sympathy selling",
        "Options implied volatility will spike — elevated put premiums expected through earnings",
      ],
      riskLevel: "high",
    },
  },
  {
    id: "9",
    title: "Gold prints record high at $2,480 as geopolitical risk premium expands",
    summary:
      "Spot gold surpassed its previous all-time high as escalating Middle East tensions drove safe-haven flows, with central bank demand from emerging market economies providing an additional bid.",
    source: "Kitco",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 680).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.67,
    assets: [
      { symbol: "GC=F", type: "commodity" },
      { symbol: "GLD", type: "stock" },
    ],
    aiAnalysis: {
      summary:
        "Gold's breakout to new highs is underpinned by multiple concurrent drivers: geopolitical risk premium, central bank accumulation, and real rate compression expectations. This is a more durable setup than previous breakouts driven by a single factor.",
      impactScore: 0.7,
      timeframe: "medium-term",
      keyPoints: [
        "Central bank gold demand running at highest pace since 1967 according to WGC data",
        "Silver historically follows gold with 4–6 week lag — watch XAG as a corroborating signal",
        "Gold miners (GDX, GDXJ) offer leveraged exposure and remain undervalued relative to spot",
      ],
      riskLevel: "low",
    },
  },
  {
    id: "10",
    title: "Microsoft Azure growth re-accelerates to 31% YoY in Q3 — cloud arms race intensifies",
    summary:
      "Microsoft reported Azure revenue growth of 31% year-over-year, beating estimates of 28.6%, fueled by AI workload migration and the Copilot integration across enterprise customers.",
    source: "Bloomberg",
    url: "#",
    publishedAt: new Date(Date.now() - 1000 * 60 * 820).toISOString(),
    sentiment: "bullish",
    sentimentScore: 0.83,
    assets: [
      { symbol: "MSFT", type: "stock" },
      { symbol: "AMZN", type: "stock" },
    ],
    aiAnalysis: {
      summary:
        "Azure's re-acceleration is a significant data point for the AI infrastructure thesis. It suggests enterprise AI spending is translating into durable cloud consumption growth, not just one-time pilots. This puts competitive pressure on AWS to demonstrate similar AI-driven acceleration.",
      impactScore: 0.85,
      timeframe: "short-term",
      keyPoints: [
        "Beat against a conservative setup raises probability of positive estimate revision cycle",
        "Copilot seat expansion is a high-margin revenue stream not yet fully modeled by consensus",
        "AWS re:Invent positioning and Google Cloud's next earnings now become key watch events",
      ],
      riskLevel: "low",
    },
  },
];

export default function NewsPage() {
  const [sentiment, setSentiment] = useState<SentimentFilter>("all");
  const [assetType, setAssetType] = useState<AssetTypeFilter>("all");
  const [source, setSource] = useState("all");

  const sources = useMemo(
    () => Array.from(new Set(SAMPLE_NEWS.map((n) => n.source))).sort(),
    [],
  );

  const filtered = useMemo(() => {
    return SAMPLE_NEWS.filter((item) => {
      if (sentiment !== "all" && item.sentiment !== sentiment) return false;
      if (assetType !== "all" && !item.assets.some((a) => a.type === assetType)) return false;
      if (source !== "all" && item.source !== source) return false;
      return true;
    });
  }, [sentiment, assetType, source]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Newspaper className="text-accent h-5 w-5" />
            <h1 className="text-xl font-semibold tracking-tight">News Hub</h1>
          </div>
          <p className="text-muted mt-1 text-sm">
            Market news with AI-powered sentiment analysis and impact assessment.
          </p>
        </div>
      </div>

      <NewsFilterBar
        sentiment={sentiment}
        assetType={assetType}
        source={source}
        sources={sources}
        onSentimentChange={setSentiment}
        onAssetTypeChange={setAssetType}
        onSourceChange={setSource}
        totalCount={SAMPLE_NEWS.length}
        filteredCount={filtered.length}
      />

      <div className="bg-card border-border rounded-lg border">
        {filtered.length === 0 ? (
          <div className="text-muted flex flex-col items-center justify-center py-16 text-sm">
            <Newspaper className="mb-3 h-8 w-8 opacity-30" />
            No articles match the current filters.
          </div>
        ) : (
          <div className="px-1 py-1">
            {filtered.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
