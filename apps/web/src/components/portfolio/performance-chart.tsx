"use client";
import { useEffect, useRef } from "react";
import * as d3 from "d3";
import { cn } from "@/lib/utils";

function generatePerformanceData(currentValue: number, days: number) {
  const points: { date: Date; value: number }[] = [];
  const today = new Date();
  let val = currentValue * 0.72;
  for (let i = days; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    val *= 1 + (Math.random() * 0.03 - 0.01);
    if (i === 0) val = currentValue;
    points.push({ date, value: val });
  }
  return points;
}

interface PerformanceChartProps {
  totalValue: number;
  className?: string;
}

export function PerformanceChart({ totalValue, className }: PerformanceChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const data = generatePerformanceData(totalValue, 90);

  useEffect(() => {
    if (!svgRef.current) return;

    const el = svgRef.current;
    const W = el.clientWidth || 400;
    const H = 140;
    const margin = { top: 8, right: 8, bottom: 24, left: 48 };
    const innerW = W - margin.left - margin.right;
    const innerH = H - margin.top - margin.bottom;

    const svg = d3.select(el);
    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${W} ${H}`).attr("preserveAspectRatio", "none");

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleTime()
      .domain(d3.extent(data, (d) => d.date) as [Date, Date])
      .range([0, innerW]);

    const [minVal, maxVal] = d3.extent(data, (d) => d.value) as [number, number];
    const padding = (maxVal - minVal) * 0.1;
    const yScale = d3
      .scaleLinear()
      .domain([minVal - padding, maxVal + padding])
      .range([innerH, 0]);

    const lineGenerator = d3
      .line<{ date: Date; value: number }>()
      .x((d) => xScale(d.date))
      .y((d) => yScale(d.value))
      .curve(d3.curveCatmullRom.alpha(0.5));

    const areaGenerator = d3
      .area<{ date: Date; value: number }>()
      .x((d) => xScale(d.date))
      .y0(innerH)
      .y1((d) => yScale(d.value))
      .curve(d3.curveCatmullRom.alpha(0.5));

    const gradId = "perf-grad";
    const defs = svg.append("defs");
    const grad = defs
      .append("linearGradient")
      .attr("id", gradId)
      .attr("x1", "0")
      .attr("y1", "0")
      .attr("x2", "0")
      .attr("y2", "1");
    grad.append("stop").attr("offset", "0%").attr("stop-color", "#3b82f6").attr("stop-opacity", 0.3);
    grad.append("stop").attr("offset", "100%").attr("stop-color", "#3b82f6").attr("stop-opacity", 0);

    g.append("path")
      .datum(data)
      .attr("fill", `url(#${gradId})`)
      .attr("d", areaGenerator);

    g.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6")
      .attr("stroke-width", 1.5)
      .attr("d", lineGenerator);

    const yAxis = d3
      .axisLeft(yScale)
      .ticks(4)
      .tickFormat((d) => `$${((d as number) / 1000).toFixed(0)}K`);

    g.append("g")
      .call(yAxis)
      .call((ax) => ax.select(".domain").remove())
      .call((ax) =>
        ax
          .selectAll(".tick line")
          .attr("x2", innerW)
          .attr("stroke", "#1e1e2e")
          .attr("stroke-dasharray", "3,3"),
      )
      .call((ax) =>
        ax
          .selectAll("text")
          .attr("x", -6)
          .attr("fill", "#8888a0")
          .style("font-size", "10px"),
      );

    const xAxis = d3.axisBottom(xScale).ticks(5).tickFormat(d3.timeFormat("%b %d") as any);

    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(xAxis)
      .call((ax) => ax.select(".domain").remove())
      .call((ax) => ax.selectAll(".tick line").remove())
      .call((ax) =>
        ax
          .selectAll("text")
          .attr("fill", "#8888a0")
          .style("font-size", "10px"),
      );
  }, [data, totalValue]);

  return (
    <div className={cn("bg-card border-border rounded-lg border p-4", className)}>
      <h3 className="mb-3 text-sm font-medium">Portfolio Performance (90d)</h3>
      <svg ref={svgRef} className="h-36 w-full" />
    </div>
  );
}
