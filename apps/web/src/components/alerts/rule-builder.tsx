"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConditionBlock } from "./condition-block";
import { ChannelSelector } from "./channel-selector";
import type { Condition, ConditionType } from "./condition-block";
import type { Channel } from "./channel-selector";
import type { AssetType } from "@marketpulse/shared";

interface AssetOption {
  symbol: string;
  name: string;
  type: AssetType;
}

export const ASSET_OPTIONS: AssetOption[] = [
  { symbol: "AAPL", name: "Apple Inc.", type: "stock" },
  { symbol: "MSFT", name: "Microsoft Corp.", type: "stock" },
  { symbol: "NVDA", name: "NVIDIA Corp.", type: "stock" },
  { symbol: "TSLA", name: "Tesla Inc.", type: "stock" },
  { symbol: "AMZN", name: "Amazon.com Inc.", type: "stock" },
  { symbol: "META", name: "Meta Platforms", type: "stock" },
  { symbol: "GOOGL", name: "Alphabet Inc.", type: "stock" },
  { symbol: "BTC-USD", name: "Bitcoin", type: "crypto" },
  { symbol: "ETH-USD", name: "Ethereum", type: "crypto" },
  { symbol: "SOL-USD", name: "Solana", type: "crypto" },
  { symbol: "GC=F", name: "Gold Futures", type: "commodity" },
  { symbol: "CL=F", name: "Crude Oil", type: "commodity" },
  { symbol: "EUR/USD", name: "Euro / US Dollar", type: "forex" },
  { symbol: "^GSPC", name: "S&P 500", type: "index" },
  { symbol: "^IXIC", name: "NASDAQ Composite", type: "index" },
];

function makeCondition(): Condition {
  return {
    id: crypto.randomUUID(),
    type: "price_above",
    value: "",
  };
}

export interface RuleFormData {
  name: string;
  symbol: string;
  groupOperator: "AND" | "OR";
  conditions: Condition[];
  channels: Channel[];
}

interface RuleBuilderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: RuleFormData) => void;
  initial?: Partial<RuleFormData>;
}

export function RuleBuilder({ open, onOpenChange, onSave, initial }: RuleBuilderProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [symbol, setSymbol] = useState(initial?.symbol ?? ASSET_OPTIONS[0]!.symbol);
  const [groupOperator, setGroupOperator] = useState<"AND" | "OR">(
    initial?.groupOperator ?? "AND",
  );
  const [conditions, setConditions] = useState<Condition[]>(
    initial?.conditions ?? [makeCondition()],
  );
  const [channels, setChannels] = useState<Channel[]>(initial?.channels ?? ["email"]);

  function handleTypeChange(id: string, type: ConditionType) {
    setConditions((prev) =>
      prev.map((c) => (c.id === id ? { ...c, type, value: "" } : c)),
    );
  }

  function handleValueChange(id: string, value: string) {
    setConditions((prev) => prev.map((c) => (c.id === id ? { ...c, value } : c)));
  }

  function handleRemove(id: string) {
    setConditions((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== id) : prev));
  }

  function handleAddCondition() {
    setConditions((prev) => [...prev, makeCondition()]);
  }

  function handleSave() {
    if (!name.trim() || conditions.length === 0) return;
    onSave({ name: name.trim(), symbol, groupOperator, conditions, channels });
    onOpenChange(false);
  }

  function handleCancel() {
    onOpenChange(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          className="bg-background border-border fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border shadow-2xl focus:outline-none"
          aria-describedby={undefined}
        >
          <div className="border-border flex items-center justify-between border-b px-5 py-4">
            <Dialog.Title className="text-sm font-semibold">Create Alert Rule</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-muted hover:text-foreground rounded p-1 transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-5 px-5 py-5">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Rule name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. AAPL breakout alert"
                className="bg-card border-border text-foreground placeholder:text-muted w-full rounded-md border px-3 py-2 text-sm focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Asset</label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="bg-card border-border text-foreground w-full rounded-md border px-3 py-2 text-sm focus:outline-none"
              >
                {ASSET_OPTIONS.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} — {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium">Conditions</label>
                {conditions.length > 1 && (
                  <div className="flex rounded-md border border-border overflow-hidden">
                    {(["AND", "OR"] as const).map((op) => (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setGroupOperator(op)}
                        className={cn(
                          "px-2.5 py-0.5 text-[10px] font-semibold transition-colors",
                          groupOperator === op
                            ? "bg-accent-muted text-accent"
                            : "text-muted hover:text-foreground",
                        )}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {conditions.map((cond, i) => (
                  <ConditionBlock
                    key={cond.id}
                    condition={cond}
                    index={i}
                    groupOperator={groupOperator}
                    showOperator={conditions.length > 1}
                    onTypeChange={handleTypeChange}
                    onValueChange={handleValueChange}
                    onRemove={handleRemove}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddCondition}
                className="text-muted hover:text-foreground hover:bg-card-hover flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add condition
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">Notify via</label>
              <div className="bg-card border-border rounded-md border px-3 py-3">
                <ChannelSelector selected={channels} onChange={setChannels} />
              </div>
            </div>
          </div>

          <div className="border-border flex items-center justify-end gap-2 border-t px-5 py-4">
            <button
              type="button"
              onClick={handleCancel}
              className="border-border hover:bg-card-hover rounded-md border px-3 py-1.5 text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim()}
              className="bg-accent text-background disabled:bg-accent/40 rounded-md px-4 py-1.5 text-xs font-medium transition-opacity disabled:cursor-not-allowed"
            >
              Save rule
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
