export type SentimentLabel = "bearish" | "neutral" | "bullish";

export interface NewsArticle {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  contentSnippet: string;
  imageUrl: string | null;
  symbols: string[];
}

export interface NewsAnalysis {
  articleId: string;
  sentimentScore: number;
  sentimentLabel: SentimentLabel;
  confidence: number;
  impactSummary: string | null;
  affectedAssets: AffectedAsset[];
  historicalPatterns: string | null;
  timeframe: "immediate" | "short-term" | "medium-term" | null;
  severity: "low" | "medium" | "high" | "critical" | null;
  analyzedByModel: string;
  cachedUntil: string;
}

export interface AffectedAsset {
  symbol: string;
  impact: "positive" | "negative" | "neutral";
  reasoning: string;
}

export interface NewsArticleWithAnalysis extends NewsArticle {
  analysis: NewsAnalysis | null;
}
