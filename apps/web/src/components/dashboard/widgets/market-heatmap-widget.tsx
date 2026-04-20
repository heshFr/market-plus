"use client";
import { useEffect, useRef } from "react";
import * as d3 from "d3";

interface SectorEntry {
  name: string;
  value: number;
  changePct: number;
}

const SAMPLE_SECTORS: SectorEntry[] = [
  { name: "Technology", value: 14000, changePct: 1.8 },
  { name: "Healthcare", value: 7800, changePct: -0.4 },
  { name: "Financials", value: 9200, changePct: 0.6 },
  { name: "Consumer Discretionary", value: 6400, changePct: 2.1 },
  { name: "Communication Services", value: 5500, changePct: -1.2 },
  { name: "Industrials", value: 4800, changePct: 0.9 },
  { name: "Energy", value: 3900, changePct: -2.4 },
  { name: "Utilities", value: 2100, changePct: 0.2 },
  { name: "Materials", value: 2600, changePct: -0.8 },
  { name: "Real Estate", value: 1800, changePct: 1.4 },
  { name: "Consumer Staples", value: 3200, changePct: 0.3 },
];

function colorForChange(pct: number): string {
  const clamped = Math.max(-3, Math.min(3, pct));
  const t = (clamped + 3) / 6;
  return d3.interpolateRgbBasis(["#ef4444", "#1e1e2e", "#22c55e"])(t);
}

export function MarketHeatmapWidget({
  data = SAMPLE_SECTORS,
}: { data?: SectorEntry[] } = {}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const render = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width === 0 || height === 0) return;

      d3.select(el).selectAll("*").remove();

      const root = d3
        .hierarchy<SectorEntry | { children: SectorEntry[] }>({ children: data } as any)
        .sum((d: any) => d.value ?? 0)
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

      const treemap = d3.treemap<SectorEntry>().size([width, height]).padding(2).round(true);
      treemap(root as any);

      const svg = d3.select(el).append("svg").attr("width", width).attr("height", height);

      const node = svg
        .selectAll("g")
        .data(root.leaves() as d3.HierarchyRectangularNode<SectorEntry>[])
        .join("g")
        .attr("transform", (d) => `translate(${d.x0},${d.y0})`);

      node
        .append("rect")
        .attr("width", (d) => d.x1 - d.x0)
        .attr("height", (d) => d.y1 - d.y0)
        .attr("fill", (d) => colorForChange(d.data.changePct))
        .attr("rx", 4);

      node
        .append("text")
        .attr("x", 6)
        .attr("y", 14)
        .attr("fill", "#f0f0f5")
        .style("font", "11px Inter, system-ui")
        .text((d) => d.data.name);

      node
        .append("text")
        .attr("x", 6)
        .attr("y", 28)
        .attr("fill", "#f0f0f5")
        .style("font", "10px JetBrains Mono")
        .text((d) => `${d.data.changePct >= 0 ? "+" : ""}${d.data.changePct.toFixed(2)}%`);
    };

    render();
    const obs = new ResizeObserver(render);
    obs.observe(el);
    return () => obs.disconnect();
  }, [data]);

  return <div ref={ref} className="h-full w-full" />;
}
