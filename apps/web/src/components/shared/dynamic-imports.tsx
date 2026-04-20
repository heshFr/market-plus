import dynamic from "next/dynamic";

const SkeletonBlock = ({ className }: { className?: string }) => (
  <div className={`skeleton rounded-xl ${className ?? ""}`} />
);

export const GlobeVisualization = dynamic(
  () => import("@/components/charts/globe-visualization").then((m) => m.GlobeVisualization),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-full w-full" />,
  },
);

export const MarketHeatmapWidget = dynamic(
  () =>
    import("@/components/dashboard/widgets/market-heatmap-widget").then(
      (m) => m.MarketHeatmapWidget,
    ),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-72 w-full" />,
  },
);

export const PriceChartWidget = dynamic(
  () =>
    import("@/components/dashboard/widgets/price-chart-widget").then((m) => m.PriceChartWidget),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-72 w-full" />,
  },
);
