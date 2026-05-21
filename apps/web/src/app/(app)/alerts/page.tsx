"use client";

import { useMemo, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { Bell, BellRing, Plus, History, ShieldAlert, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { AssetChip } from "@/components/shared/asset-chip";
import { formatRelativeTime } from "@/lib/format";
import { RuleBuilder, ASSET_OPTIONS } from "@/components/alerts/rule-builder";
import { AlertHistoryList } from "@/components/alerts/alert-history-list";
import type { HistoryEntry } from "@/components/alerts/alert-history-list";
import type { RuleFormData } from "@/components/alerts/rule-builder";
import type { AssetType } from "@marketpulse/shared";
import { trpc } from "@/lib/trpc";

type TabId = "rules" | "history";

interface DerivedRule {
  id: string;
  name: string;
  symbol: string;
  assetType: AssetType;
  conditionSummary: string;
  channels: string[];
  enabled: boolean;
  createdAt: string;
}

function deriveRule(row: {
  id: string;
  name: string;
  conditions: unknown;
  channels: unknown;
  isActive: boolean;
  createdAt: Date;
}): DerivedRule {
  const cond = (row.conditions ?? {}) as { rules?: Array<Record<string, unknown>>; operator?: string };
  const firstRule = cond.rules?.[0] ?? {};
  const symbol = typeof firstRule.symbol === "string" ? firstRule.symbol : "—";
  const meta = ASSET_OPTIONS.find((a) => a.symbol === symbol);
  const summary = (cond.rules ?? [])
    .map((r) => {
      const t = r.type;
      if (t === "price_above") return `Price > ${r.value}`;
      if (t === "price_below") return `Price < ${r.value}`;
      if (t === "price_change_pct") return `Δ ${r.value}% / ${r.period ?? "24h"}`;
      if (t === "sentiment_shift") return `Sentiment → ${r.direction ?? "shift"}`;
      if (t === "volume_spike") return `Volume ×${r.multiplier ?? 2}`;
      return String(t ?? "rule");
    })
    .join(` ${cond.operator ?? "AND"} `);
  return {
    id: row.id,
    name: row.name,
    symbol,
    assetType: (meta?.type ?? "stock") as AssetType,
    conditionSummary: summary || "—",
    channels: Array.isArray(row.channels) ? (row.channels as string[]) : [],
    enabled: row.isActive,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : new Date(row.createdAt).toISOString(),
  };
}

function channelLabel(ch: string): string {
  const map: Record<string, string> = {
    in_app: "In-app",
    email: "Email",
    push: "Push",
    telegram: "Telegram",
    discord: "Discord",
  };
  return map[ch] ?? ch;
}

function formToConditions(data: RuleFormData): {
  operator: "AND" | "OR";
  rules: Array<Record<string, unknown>>;
} {
  return {
    operator: data.groupOperator,
    rules: data.conditions.map((c) => {
      const base = { type: c.type, symbol: data.symbol };
      switch (c.type) {
        case "price_above": return { ...base, type: "price_above", value: c.value, operator: "gt" };
        case "price_below": return { ...base, type: "price_below", value: c.value, operator: "lt" };
        case "pct_change_above": return { ...base, type: "price_change_pct", value: c.value, operator: "gt", period: "24h" };
        case "pct_change_below": return { ...base, type: "price_change_pct", value: c.value, operator: "lt", period: "24h" };
        case "sentiment_bullish": return { ...base, type: "sentiment_shift", direction: "bullish" };
        case "sentiment_bearish": return { ...base, type: "sentiment_shift", direction: "bearish" };
        default: return base;
      }
    }),
  };
}

export default function AlertsPage() {
  const [tab, setTab] = useState<TabId>("rules");
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DerivedRule | null>(null);

  const utils = trpc.useUtils();
  const rulesQ = trpc.alerts.list.useQuery(undefined, { staleTime: 30_000 });
  const create = trpc.alerts.create.useMutation({ onSuccess: () => utils.alerts.list.invalidate() });
  const updateRule = trpc.alerts.update.useMutation({ onSuccess: () => utils.alerts.list.invalidate() });
  const removeRule = trpc.alerts.delete.useMutation({ onSuccess: () => utils.alerts.list.invalidate() });

  const rules = useMemo(() => (rulesQ.data ?? []).map(deriveRule), [rulesQ.data]);
  const activeCount = rules.filter((r) => r.enabled).length;

  function handleToggle(id: string) {
    const r = rules.find((x) => x.id === id);
    if (!r) return;
    updateRule.mutate({ id, isActive: !r.enabled });
  }
  function handleDelete(id: string) {
    removeRule.mutate({ id });
  }
  function handleCreate() {
    setEditTarget(null);
    setBuilderOpen(true);
  }
  function handleSave(data: RuleFormData) {
    create.mutate({
      name: data.name,
      conditions: formToConditions(data) as never,
      channels: data.channels as never,
      cooldownMinutes: 30,
      expiresAt: null,
    });
  }

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "rules",   label: "Rules",   icon: <ShieldAlert className="h-3.5 w-3.5" /> },
    { id: "history", label: "History", icon: <History className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10 sm:px-6">
      <header className="border-b border-[var(--color-border-subtle)] pb-6">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
          Alerts · Personal triggers
        </p>
        <div className="mt-2 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
              Custom signals
            </h1>
            <p className="mt-3 max-w-xl text-base text-[var(--color-text-secondary)]">
              Set price, percent-change, or sentiment-shift rules per asset. We respect quiet hours and never exceed
              your daily push cap.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreate}
            className="flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-2 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            New rule
          </button>
        </div>
        <p className="mt-4 text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
          <span className="font-mono-numbers text-[var(--color-text-primary)]">{activeCount}</span> active ·
          {" "}
          <span className="font-mono-numbers">{rules.length}</span> total
        </p>
      </header>

      <div className="flex items-center gap-1 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors",
              tab === t.id
                ? "bg-[var(--color-raised)] text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "rules" ? (
        rulesQ.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : rules.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-12 text-center">
            <Bell className="mx-auto h-8 w-8 text-[var(--color-text-tertiary)]" />
            <p className="mt-3 font-display text-2xl text-[var(--color-text-primary)]">No alert rules yet.</p>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Set a price threshold, percent move, or sentiment shift. We'll watch the market for you.
            </p>
            <button
              type="button"
              onClick={handleCreate}
              className="mt-4 inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-4 py-2 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)]"
            >
              Create your first rule
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {rules.map((rule) => (
              <RuleRow
                key={rule.id}
                rule={rule}
                onToggle={handleToggle}
                onDelete={handleDelete}
                disabled={updateRule.isPending || removeRule.isPending}
              />
            ))}
          </div>
        )
      ) : (
        <HistoryTab />
      )}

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

function HistoryTab() {
  const history = trpc.alerts.history.useQuery({ limit: 50 });
  if (history.isLoading) {
    return <div className="skeleton h-48 w-full rounded-lg" />;
  }
  const entries: HistoryEntry[] = (history.data ?? []).map((r) => {
    const meta = (r.triggerData ?? {}) as Record<string, unknown>;
    return {
      id: r.id,
      ruleName: typeof meta.ruleName === "string" ? meta.ruleName : "Rule fired",
      symbol: typeof meta.symbol === "string" ? meta.symbol : "—",
      assetType: (typeof meta.assetType === "string" ? meta.assetType : "stock") as HistoryEntry["assetType"],
      conditionMet: typeof meta.conditionMet === "string" ? meta.conditionMet : "Condition matched",
      triggeredAt: r.triggeredAt instanceof Date ? r.triggeredAt.toISOString() : new Date(r.triggeredAt).toISOString(),
    };
  });
  return <AlertHistoryList entries={entries} />;
}

function RuleRow({
  rule,
  onToggle,
  onDelete,
  disabled,
}: {
  rule: DerivedRule;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={cn(
        "group grid grid-cols-[auto_1fr_auto] items-start gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 transition-colors",
        !rule.enabled && "opacity-60",
      )}
    >
      <div className="pt-0.5">
        {rule.enabled ? (
          <BellRing className="h-4 w-4 text-[var(--color-up)]" />
        ) : (
          <Bell className="h-4 w-4 text-[var(--color-text-tertiary)]" />
        )}
      </div>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-display text-base text-[var(--color-text-primary)]">{rule.name}</span>
          <AssetChip symbol={rule.symbol} type={rule.assetType} />
        </div>
        <p className="font-mono-numbers text-[12px] text-[var(--color-text-secondary)]">{rule.conditionSummary}</p>
        <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
          <span>via</span>
          {rule.channels.map((ch) => (
            <span key={ch} className="rounded-full bg-[var(--color-canvas)] px-2 py-0.5">
              {channelLabel(ch)}
            </span>
          ))}
          <span>· created {formatRelativeTime(rule.createdAt)}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onDelete(rule.id)}
          disabled={disabled}
          aria-label="Delete rule"
          className="rounded p-1.5 text-[var(--color-text-tertiary)] opacity-0 transition-opacity hover:text-[var(--color-down)] group-hover:opacity-100 disabled:opacity-30"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
        <Switch.Root
          checked={rule.enabled}
          onCheckedChange={() => onToggle(rule.id)}
          disabled={disabled}
          className={cn(
            "relative h-4 w-7 cursor-pointer rounded-full transition-colors focus:outline-none disabled:opacity-50",
            rule.enabled ? "bg-[var(--color-up)]" : "border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]",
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
  );
}
