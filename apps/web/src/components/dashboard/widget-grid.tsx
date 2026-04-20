"use client";
import { useMemo, useState, lazy, Suspense } from "react";
import dynamic from "next/dynamic";
import type { Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { useDashboardStore } from "@/stores/dashboard-store";
import { WidgetContainer } from "./widget-container";
import type { WidgetConfig, WidgetType } from "@marketpulse/shared";

const ResponsiveGridLayout = dynamic(
  () => import("react-grid-layout").then((m) => m.Responsive),
  { ssr: false },
) as unknown as typeof import("react-grid-layout").Responsive;

const WidthProvider = dynamic(
  () => import("react-grid-layout").then((m) => ({ default: m.WidthProvider(m.Responsive) })),
  { ssr: false },
) as unknown as React.ComponentType<React.ComponentProps<typeof import("react-grid-layout").Responsive>>;

import { WatchlistWidget } from "./widgets/watchlist-widget";
import { NewsFeedWidget } from "./widgets/news-feed-widget";
import { PriceChartWidget } from "./widgets/price-chart-widget";
import { AIInsightsWidget } from "./widgets/ai-insights-widget";
import { AlertsWidget } from "./widgets/alerts-widget";
import { PortfolioSummaryWidget } from "./widgets/portfolio-summary-widget";
import { MarketHeatmapWidget } from "./widgets/market-heatmap-widget";
import { SentimentGaugeWidget } from "./widgets/sentiment-gauge-widget";

const WIDGET_TITLES: Record<WidgetType, string> = {
  watchlist: "Watchlist",
  news_feed: "News Feed",
  price_chart: "Price Chart",
  ai_insights: "AI Insights",
  alerts: "Alerts",
  portfolio_summary: "Portfolio",
  market_heatmap: "Market Heatmap",
  sentiment_gauge: "Sentiment",
};

function WidgetRenderer({ type }: { type: WidgetType }) {
  switch (type) {
    case "watchlist":
      return <WatchlistWidget />;
    case "news_feed":
      return <NewsFeedWidget />;
    case "price_chart":
      return <PriceChartWidget />;
    case "ai_insights":
      return <AIInsightsWidget />;
    case "alerts":
      return <AlertsWidget />;
    case "portfolio_summary":
      return <PortfolioSummaryWidget />;
    case "market_heatmap":
      return <MarketHeatmapWidget />;
    case "sentiment_gauge":
      return <SentimentGaugeWidget />;
    default:
      return <div className="text-muted flex h-full items-center justify-center text-xs">Unknown widget</div>;
  }
}

export function WidgetGrid() {
  const widgets = useDashboardStore((s) => s.widgets);
  const setWidgets = useDashboardStore((s) => s.setWidgets);
  const isEditing = useDashboardStore((s) => s.isEditing);
  const setEditing = useDashboardStore((s) => s.setEditing);
  const [breakpoint, setBreakpoint] = useState<string>("lg");

  const layouts = useMemo(() => {
    const lg = widgets.map<Layout>((w) => ({
      i: w.id,
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      minW: 2,
      minH: 2,
    }));
    return { lg, md: lg, sm: lg, xs: lg, xxs: lg };
  }, [widgets]);

  const onLayoutChange = (current: Layout[]) => {
    if (breakpoint !== "lg") return;
    const byId = new Map(current.map((l) => [l.i, l]));
    const next: WidgetConfig[] = widgets.map((w) => {
      const l = byId.get(w.id);
      return l ? { ...w, x: l.x, y: l.y, w: l.w, h: l.h } : w;
    });
    setWidgets(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(!isEditing)}
          className="border-border bg-card hover:bg-card-hover rounded-md border px-3 py-1.5 text-xs transition-colors"
        >
          {isEditing ? "Done editing" : "Edit layout"}
        </button>
      </div>

      <WidthProvider
        className="layout"
        layouts={layouts}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
        cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
        rowHeight={64}
        margin={[12, 12]}
        isDraggable={isEditing}
        isResizable={isEditing}
        draggableHandle=".widget-drag-handle"
        onLayoutChange={onLayoutChange}
        onBreakpointChange={(bp) => setBreakpoint(bp)}
      >
        {widgets.map((w) => (
          <div key={w.id}>
            <WidgetContainer widgetId={w.id} title={WIDGET_TITLES[w.type]}>
              <WidgetRenderer type={w.type} />
            </WidgetContainer>
          </div>
        ))}
      </WidthProvider>
    </div>
  );
}
