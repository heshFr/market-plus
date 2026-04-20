"use client";
import { useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { Bell, BellRing, Plus, History, ShieldAlert, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { AssetChip } from "@/components/shared/asset-chip";
import { formatRelativeTime } from "@/lib/format";
import { RuleBuilder, ASSET_OPTIONS } from "@/components/alerts/rule-builder";
import { AlertHistoryList, SAMPLE_HISTORY } from "@/components/alerts/alert-history-list";
import type { RuleFormData } from "@/components/alerts/rule-builder";
import type { AssetType } from "@marketpulse/shared";

type TabId = "rules" | "history";

interface AlertRule {
  id: string;
  name: string;
  symbol: string;
  assetType: AssetType;
  conditionSummary: string;
  channels: string[];
  enabled: boolean;
  lastTriggeredAt?: string;
}

const now = Date.now();
const t = (ms: number) => new Date(now - ms).toISOString();

const INITIAL_RULES: AlertRule[] = [
  {
    id: "r1",
    name: "AAPL breakout",
    symbol: "AAPL",
    assetType: "stock",
    conditionSummary: "Price > $245",
    channels: ["email", "push"],
    enabled: true,
    lastTriggeredAt: t(1000 * 60 * 8),
  },
  {
    id: "r2",
    name: "BTC volatility spike",
    symbol: "BTC-USD",
    assetType: "crypto",
    conditionSummary: "24h change > 5%",
    channels: ["push", "telegram"],
    enabled: true,
  },
  {
    id: "r3",
    name: "Gold all-time high watch",
    symbol: "GC=F",
    assetType: "commodity",
    conditionSummary: "Price > $2,480",
    channels: ["email"],
    enabled: false,
    lastTriggeredAt: t(1000 * 60 * 60 * 14),
  },
  {
    id: "r4",
    name: "S&P 500 sentiment turn",
    symbol: "^GSPC",
    assetType: "index",
    conditionSummary: "AI sentiment crosses bearish",
    channels: ["email", "discord"],
    enabled: true,
    lastTriggeredAt: t(1000 * 60 * 95),
  },
  {
    id: "r5",
    name: "EUR/USD range break",
    symbol: "EUR/USD",
    assetType: "forex",
    conditionSummary: "Price < 1.0850",
    channels: ["push"],
    enabled: true,
    lastTriggeredAt: t(1000 * 60 * 60 * 7),
  },
  {
    id: "r6",
    name: "NVDA momentum alert",
    symbol: "NVDA",
    assetType: "stock",
    conditionSummary: "Price > $880 AND 24h change > 3%",
    channels: ["email", "push", "telegram"],
    enabled: false,
  },
];

function channelLabel(ch: string): string {
  const map: Record<string, string> = {
    email: "Email",
    push: "Push",
    telegram: "Telegram",
    discord: "Discord",
  };
  return map[ch] ?? ch;
}

function conditionSummaryFromForm(data: RuleFormData): string {
  const parts = data.conditions
    .map((c) => {
      if (c.type === "price_above") return `Price > $${c.value}`;
      if (c.type === "price_below") return `Price < $${c.value}`;
      if (c.type === "pct_change_above") return `24h change > ${c.value}%`;
      if (c.type === "pct_change_below") return `24h change < ${c.value}%`;
      if (c.type === "sentiment_bullish") return "AI sentiment crosses bullish";
      if (c.type === "sentiment_bearish") return "AI sentiment crosses bearish";
      return "";
    })
    .filter(Boolean);
  return parts.join(` ${data.groupOperator} `);
}

export default function AlertsPage() {
  const [tab, setTab] = useState<TabId>("rules");
  const [rules, setRules] = useState<AlertRule[]>(INITIAL_RULES);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AlertRule | null>(null);

  function handleToggle(id: string) {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    );
  }

  function handleDelete(id: string) {
    setRules((prev) => prev.filter((r) => r.id !== id));
  }

  function handleEdit(rule: AlertRule) {
    setEditTarget(rule);
    setBuilderOpen(true);
  }

  function handleCreate() {
    setEditTarget(null);
    setBuilderOpen(true);
  }

  function handleSave(data: RuleFormData) {
    const assetMeta = ASSET_OPTIONS.find((a) => a.symbol === data.symbol);
    const newRule: AlertRule = {
      id: editTarget?.id ?? crypto.randomUUID(),
      name: data.name,
      symbol: data.symbol,
      assetType: assetMeta?.type ?? "stock",
      conditionSummary: conditionSummaryFromForm(data),
      channels: data.channels,
      enabled: editTarget?.enabled ?? true,
      lastTriggeredAt: editTarget?.lastTriggeredAt,
    };
    if (editTarget) {
      setRules((prev) => prev.map((r) => (r.id === editTarget.id ? newRule : r)));
    } else {
      setRules((prev) => [...prev, newRule]);
    }
  }

  const activeCount = rules.filter((r) => r.enabled).length;

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    {
      id: "rules",
      label: "My Rules",
      icon: <ShieldAlert className="h-3.5 w-3.5" />,
    },
    {
      id: "history",
      label: "History",
      icon: <History className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Bell className="text-accent h-5 w-5" />
            <h1 className="text-xl font-semibold tracking-tight">Alerts</h1>
          </div>
          <p className="text-muted mt-1 text-sm">
            {activeCount} active {activeCount === 1 ? "rule" : "rules"} across {rules.length} total.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="bg-accent text-background flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Alert
        </button>
      </div>

      <div className="bg-card border-border flex items-center gap-1 rounded-lg border p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              tab === t.id
                ? "bg-accent-muted text-accent"
                : "text-muted hover:text-foreground hover:bg-card-hover",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "rules" && (
        <div className="space-y-2">
          {rules.length === 0 ? (
            <div className="border-border bg-card flex flex-col items-center justify-center rounded-lg border py-16">
              <Bell className="text-muted mb-3 h-8 w-8 opacity-30" />
              <p className="text-muted text-sm">No alert rules yet.</p>
              <button
                type="button"
                onClick={handleCreate}
                className="text-accent mt-3 text-xs underline underline-offset-2"
              >
                Create your first rule
              </button>
            </div>
          ) : (
            rules.map((rule) => (
              <RuleRow
                key={rule.id}
                rule={rule}
                onToggle={handleToggle}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            ))
          )}
        </div>
      )}

      {tab === "history" && <AlertHistoryList entries={SAMPLE_HISTORY} />}

      <RuleBuilder
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        onSave={handleSave}
        initial={
          editTarget
            ? {
                name: editTarget.name,
                symbol: editTarget.symbol,
                channels: editTarget.channels as import("@/components/alerts/channel-selector").Channel[],
              }
            : undefined
        }
      />
    </div>
  );
}

interface RuleRowProps {
  rule: AlertRule;
  onToggle: (id: string) => void;
  onEdit: (rule: AlertRule) => void;
  onDelete: (id: string) => void;
}

function RuleRow({ rule, onToggle, onEdit, onDelete }: RuleRowProps) {
  return (
    <div
      className={cn(
        "bg-card border-border group rounded-lg border px-4 py-3 transition-colors",
        !rule.enabled && "opacity-60",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0">
          {rule.lastTriggeredAt && rule.enabled ? (
            <BellRing className="text-warning h-4 w-4" />
          ) : (
            <Bell className={rule.enabled ? "text-accent h-4 w-4" : "text-muted h-4 w-4"} />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium leading-none">{rule.name}</span>
            <AssetChip symbol={rule.symbol} type={rule.assetType} />
          </div>
          <p className="text-muted text-xs">{rule.conditionSummary}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-muted text-[11px]">
              via {rule.channels.map(channelLabel).join(", ")}
            </span>
            {rule.lastTriggeredAt && (
              <span className="text-warning text-[11px]">
                last triggered {formatRelativeTime(rule.lastTriggeredAt)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1 group-hover:flex">
            <button
              type="button"
              onClick={() => onEdit(rule)}
              className="text-muted hover:text-foreground rounded p-1 transition-colors"
              aria-label="Edit rule"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(rule.id)}
              className="text-muted hover:text-danger rounded p-1 transition-colors"
              aria-label="Delete rule"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <Switch.Root
            checked={rule.enabled}
            onCheckedChange={() => onToggle(rule.id)}
            className={cn(
              "relative h-4 w-7 cursor-pointer rounded-full transition-colors focus:outline-none",
              rule.enabled ? "bg-accent" : "bg-card-hover border-border border",
            )}
          >
            <Switch.Thumb
              className={cn(
                "block h-3 w-3 rounded-full bg-white shadow transition-transform",
                rule.enabled ? "translate-x-3.5" : "translate-x-0.5",
              )}
            />
          </Switch.Root>
        </div>
      </div>
    </div>
  );
}
