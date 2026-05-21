"use client";
import { useState } from "react";
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  Clock,
  Sun,
  Zap,
  BarChart3,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/format";

export type InsightType = "morning_briefing" | "impact" | "weekly_report";
export type BiasTone = "bullish" | "bearish" | "neutral";

interface MorningBriefingDetail {
  keyThemes: string[];
  marketOutlook: string;
  watchlist: { symbol: string; note: string }[];
  riskFactors: string[];
}

interface ImpactDetail {
  affectedAssets: { symbol: string; direction: "up" | "down" | "mixed"; note: string }[];
  expectedDirection: "up" | "down" | "mixed";
  confidence: number;
  timeframe: string;
  reasoning: string;
}

interface WeeklyReportDetail {
  sectorPerformance: { sector: string; change: number }[];
  topPerformers: { symbol: string; change: number }[];
  bottomPerformers: { symbol: string; change: number }[];
  weeklyOutlook: string;
}

export interface Insight {
  id: string;
  type: InsightType;
  title: string;
  summary: string;
  bias: BiasTone;
  generatedAt: string;
  detail: MorningBriefingDetail | ImpactDetail | WeeklyReportDetail;
}

const typeConfig: Record<InsightType, { label: string; Icon: LucideIcon; bg: string; text: string }> = {
  morning_briefing: {
    label: "Morning Briefing",
    Icon: Sun,
    bg: "bg-accent-muted",
    text: "text-accent",
  },
  impact: {
    label: "Impact Report",
    Icon: Zap,
    bg: "bg-warning-muted",
    text: "text-warning",
  },
  weekly_report: {
    label: "Weekly Report",
    Icon: BarChart3,
    bg: "bg-success-muted",
    text: "text-success",
  },
};

const biasConfig: Record<BiasTone, { Icon: LucideIcon; cls: string; label: string }> = {
  bullish: { Icon: TrendingUp, cls: "text-success", label: "Bullish" },
  bearish: { Icon: TrendingDown, cls: "text-danger", label: "Bearish" },
  neutral: { Icon: Minus, cls: "text-warning", label: "Neutral" },
};

function MorningBriefingExpanded({ detail }: { detail: MorningBriefingDetail }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Key Themes</p>
        <ul className="space-y-1">
          {detail.keyThemes.map((theme, i) => (
            <li key={i} className="text-foreground/85 flex items-start gap-2 text-xs leading-relaxed">
              <span className="text-accent mt-0.5 shrink-0 text-[10px]">›</span>
              {theme}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Market Outlook</p>
        <p className="text-foreground/85 text-xs leading-relaxed">{detail.marketOutlook}</p>
      </div>

      <div>
        <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Watchlist</p>
        <div className="flex flex-wrap gap-2">
          {detail.watchlist.map((item) => (
            <div key={item.symbol} className="bg-card-hover border-border rounded-md border px-2.5 py-1.5">
              <p className="text-foreground font-mono-numbers text-xs font-medium">{item.symbol}</p>
              <p className="text-muted text-[11px] leading-snug">{item.note}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Risk Factors</p>
        <ul className="space-y-1">
          {detail.riskFactors.map((rf, i) => (
            <li key={i} className="text-danger/80 flex items-start gap-2 text-xs leading-relaxed">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {rf}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ImpactExpanded({ detail }: { detail: ImpactDetail }) {
  const confidencePct = Math.round(detail.confidence * 100);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Reasoning</p>
        <p className="text-foreground/85 text-xs leading-relaxed">{detail.reasoning}</p>
      </div>

      <div>
        <p className="text-muted mb-2 text-[11px] font-medium uppercase tracking-wider">Affected Assets</p>
        <div className="space-y-1.5">
          {detail.affectedAssets.map((asset) => (
            <div key={asset.symbol} className="flex items-start gap-3">
              <span
                className={cn(
                  "font-mono-numbers mt-0.5 min-w-[48px] text-xs font-semibold",
                  asset.direction === "up" ? "text-success" : asset.direction === "down" ? "text-danger" : "text-warning",
                )}
              >
                {asset.symbol}
              </span>
              <span className="text-muted text-xs leading-relaxed">{asset.note}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-1.5">
          <Clock className="text-muted h-3 w-3" />
          <span className="text-muted text-[11px]">{detail.timeframe}</span>
        </div>

        <div className="flex flex-1 items-center gap-2">
          <span className="text-muted text-[11px]">Confidence</span>
          <div className="bg-border h-1 min-w-16 flex-1 overflow-hidden rounded-full">
            <div
              className="bg-accent h-full rounded-full transition-all"
              style={{ width: `${confidencePct}%` }}
            />
          </div>
          <span className="text-muted font-mono-numbers text-[11px]">{confidencePct}%</span>
        </div>
      </div>
    </div>
  );
}

function WeeklyReportExpanded({ detail }: { detail: WeeklyReportDetail }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-muted mb-2 text-[11px] font-medium uppercase tracking-wider">Sector Performance</p>
        <div className="space-y-1.5">
          {detail.sectorPerformance.map((s) => (
            <div key={s.sector} className="flex items-center gap-2">
              <span className="text-foreground/80 w-36 text-xs">{s.sector}</span>
              <div className="bg-border h-1 flex-1 overflow-hidden rounded-full">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    s.change >= 0 ? "bg-success" : "bg-danger",
                  )}
                  style={{ width: `${Math.min(Math.abs(s.change) * 10, 100)}%` }}
                />
              </div>
              <span
                className={cn(
                  "font-mono-numbers min-w-[48px] text-right text-xs",
                  s.change >= 0 ? "text-success" : "text-danger",
                )}
              >
                {s.change >= 0 ? "+" : ""}
                {s.change.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Top Performers</p>
          <ul className="space-y-1">
            {detail.topPerformers.map((p) => (
              <li key={p.symbol} className="flex items-center justify-between text-xs">
                <span className="text-foreground font-mono-numbers font-medium">{p.symbol}</span>
                <span className="text-success font-mono-numbers">+{p.change.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Bottom Performers</p>
          <ul className="space-y-1">
            {detail.bottomPerformers.map((p) => (
              <li key={p.symbol} className="flex items-center justify-between text-xs">
                <span className="text-foreground font-mono-numbers font-medium">{p.symbol}</span>
                <span className="text-danger font-mono-numbers">{p.change.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div>
        <p className="text-muted mb-1.5 text-[11px] font-medium uppercase tracking-wider">Week Ahead Outlook</p>
        <p className="text-foreground/85 text-xs leading-relaxed">{detail.weeklyOutlook}</p>
      </div>
    </div>
  );
}

interface InsightCardProps {
  insight: Insight;
}

export function InsightCard({ insight }: InsightCardProps) {
  const [expanded, setExpanded] = useState(false);
  const { Icon: TypeIcon, label, bg, text } = typeConfig[insight.type]!;
  const { Icon: BiasIcon, cls: biasCls } = biasConfig[insight.bias]!;

  return (
    <article
      className={cn(
        "bg-card border-border overflow-hidden rounded-lg border transition-colors",
        expanded ? "border-border" : "hover:border-[var(--color-border-hover)]",
      )}
    >
      <div
        className={cn(
          "cursor-pointer px-4 py-3.5 transition-colors",
          expanded && "bg-card-hover/20",
        )}
        onClick={() => setExpanded((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && setExpanded((v) => !v)}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", bg, text)}>
            <TypeIcon className="h-3 w-3" />
            {label}
          </span>
          <div className="flex items-center gap-2">
            <div className={cn("flex items-center gap-1 text-[11px]", biasCls)}>
              <BiasIcon className="h-3.5 w-3.5" />
            </div>
            <div className="text-muted flex items-center gap-1 text-[11px]">
              <Clock className="h-3 w-3" />
              {formatRelativeTime(insight.generatedAt)}
            </div>
            <ChevronDown
              className={cn(
                "text-muted h-4 w-4 transition-transform duration-200",
                expanded && "rotate-180",
              )}
            />
          </div>
        </div>

        <h3 className="text-foreground mb-1 text-sm font-medium leading-snug">{insight.title}</h3>
        <p className={cn("text-muted text-xs leading-relaxed", !expanded && "line-clamp-2")}>
          {insight.summary}
        </p>
      </div>

      {expanded && (
        <div className="border-border/60 bg-background/30 border-t px-4 py-4">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="text-accent h-3.5 w-3.5 shrink-0" />
            <span className="text-accent text-xs font-medium">Full AI Analysis</span>
          </div>
          {insight.type === "morning_briefing" && (
            <MorningBriefingExpanded detail={insight.detail as MorningBriefingDetail} />
          )}
          {insight.type === "impact" && (
            <ImpactExpanded detail={insight.detail as ImpactDetail} />
          )}
          {insight.type === "weekly_report" && (
            <WeeklyReportExpanded detail={insight.detail as WeeklyReportDetail} />
          )}
        </div>
      )}
    </article>
  );
}
