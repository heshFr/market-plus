export interface Portfolio {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

export interface PortfolioHolding {
  id: string;
  portfolioId: string;
  symbol: string;
  quantity: number;
  avgBuyPrice: number;
  addedAt: string;
}

export interface PortfolioHoldingWithQuote extends PortfolioHolding {
  currentPrice: number;
  currentValue: number;
  costBasis: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  dayChange: number;
  dayChangePct: number;
  allocation: number;
}

export interface PortfolioSummary {
  totalValue: number;
  totalCostBasis: number;
  totalUnrealizedPnl: number;
  totalUnrealizedPnlPct: number;
  dayChange: number;
  dayChangePct: number;
  holdings: PortfolioHoldingWithQuote[];
  allocationByType: Record<string, number>;
  allocationBySector: Record<string, number>;
}
