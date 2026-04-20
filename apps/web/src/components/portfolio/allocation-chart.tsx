"use client";
import { useEffect, useRef } from "react";
import * as d3 from "d3";
import { cn } from "@/lib/utils";
import type { AssetType } from "@marketpulse/shared";

export interface AllocationSlice {
  type: AssetType;
  label: string;
  value: number;
}

const TYPE_COLORS: Record<AssetType, string> = {
  stock:     "#3b82f6",
  crypto:    "#f59e0b",
  forex:     "#22c55e",
  commodity: "#a855f7",
  index:     "#06b6d4",
};

interface AllocationChartProps {
  slices: AllocationSlice[];
  totalValue: number;
  className?: string;
}

export function AllocationChart({ slices, totalValue, className }: AllocationChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const SIZE = 200;
  const RADIUS = SIZE / 2;
  const INNER = RADIUS * 0.58;

  useEffect(() => {
    if (!svgRef.current || slices.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${SIZE} ${SIZE}`)
      .attr("width", SIZE)
      .attr("height", SIZE)
      .append("g")
      .attr("transform", `translate(${RADIUS},${RADIUS})`);

    const pie = d3.pie<AllocationSlice>().value((d) => d.value).sort(null).padAngle(0.025);
    const arc = d3.arc<d3.PieArcDatum<AllocationSlice>>().innerRadius(INNER).outerRadius(RADIUS - 4);
    const arcHover = d3.arc<d3.PieArcDatum<AllocationSlice>>().innerRadius(INNER).outerRadius(RADIUS);

    const arcs = pie(slices);

    g.selectAll("path")
      .data(arcs)
      .join("path")
      .attr("d", arc)
      .attr("fill", (d) => TYPE_COLORS[d.data.type])
      .attr("stroke", "#0a0a0f")
      .attr("stroke-width", 1.5)
      .style("cursor", "pointer")
      .on("mouseenter", function (_, d) {
        d3.select(this)
          .transition()
          .duration(150)
          .attr("d", arcHover(d) ?? "");
      })
      .on("mouseleave", function (_, d) {
        d3.select(this)
          .transition()
          .duration(150)
          .attr("d", arc(d) ?? "");
      });
  }, [slices, SIZE, RADIUS, INNER]);

  const total = slices.reduce((s, sl) => s + sl.value, 0);

  return (
    <div className={cn("bg-card border-border rounded-lg border p-4", className)}>
      <h3 className="mb-3 text-sm font-medium">Allocation</h3>

      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <svg ref={svgRef} />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-muted text-[10px] uppercase tracking-wider">Total</span>
            <span className="font-mono-numbers text-sm font-semibold">
              ${(totalValue / 1000).toFixed(1)}K
            </span>
          </div>
        </div>

        <div className="w-full space-y-1.5">
          {slices.map((sl) => {
            const pct = total > 0 ? (sl.value / total) * 100 : 0;
            return (
              <div key={sl.type} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{ backgroundColor: TYPE_COLORS[sl.type] }}
                  />
                  <span className="text-muted text-xs">{sl.label}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-border h-1.5 w-20 overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: TYPE_COLORS[sl.type],
                      }}
                    />
                  </div>
                  <span className="font-mono-numbers text-muted w-10 text-right text-xs">
                    {pct.toFixed(1)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
