"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Holding } from "./holdings-table";
import type { AssetType } from "@marketpulse/shared";

const ASSET_OPTIONS: { symbol: string; name: string; type: AssetType }[] = [
  { symbol: "AAPL",    name: "Apple Inc.",          type: "stock"     },
  { symbol: "MSFT",    name: "Microsoft Corp.",     type: "stock"     },
  { symbol: "GOOGL",   name: "Alphabet Inc.",       type: "stock"     },
  { symbol: "AMZN",    name: "Amazon.com Inc.",     type: "stock"     },
  { symbol: "NVDA",    name: "NVIDIA Corp.",        type: "stock"     },
  { symbol: "TSLA",    name: "Tesla Inc.",          type: "stock"     },
  { symbol: "META",    name: "Meta Platforms",      type: "stock"     },
  { symbol: "BTC-USD", name: "Bitcoin",             type: "crypto"    },
  { symbol: "ETH-USD", name: "Ethereum",            type: "crypto"    },
  { symbol: "SOL-USD", name: "Solana",              type: "crypto"    },
  { symbol: "GC=F",    name: "Gold Futures",        type: "commodity" },
  { symbol: "CL=F",    name: "Crude Oil Futures",   type: "commodity" },
  { symbol: "EUR/USD", name: "Euro / US Dollar",    type: "forex"     },
  { symbol: "^GSPC",   name: "S&P 500 Index",      type: "index"     },
  { symbol: "^DJI",    name: "Dow Jones Index",     type: "index"     },
];

interface AddHoldingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (holding: Omit<Holding, "id">) => void;
}

interface FormState {
  symbol: string;
  shares: string;
  avgCost: string;
}

const EMPTY: FormState = { symbol: "", shares: "", avgCost: "" };

export function AddHoldingModal({ open, onOpenChange, onSave }: AddHoldingModalProps) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<FormState>>({});

  function validate(): boolean {
    const errs: Partial<FormState> = {};
    if (!form.symbol) errs.symbol = "Select an asset";
    const shares = parseFloat(form.shares);
    if (!form.shares || isNaN(shares) || shares <= 0) errs.shares = "Enter a positive number";
    const cost = parseFloat(form.avgCost);
    if (!form.avgCost || isNaN(cost) || cost <= 0) errs.avgCost = "Enter a positive number";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSave() {
    if (!validate()) return;
    const asset = ASSET_OPTIONS.find((a) => a.symbol === form.symbol)!;
    onSave({
      symbol: asset.symbol,
      name: asset.name,
      type: asset.type,
      shares: parseFloat(form.shares),
      avgCost: parseFloat(form.avgCost),
      currentPrice: parseFloat(form.avgCost),
    });
    setForm(EMPTY);
    setErrors({});
    onOpenChange(false);
  }

  function handleClose() {
    setForm(EMPTY);
    setErrors({});
    onOpenChange(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2",
            "bg-card border-border rounded-xl border p-5 shadow-lg focus:outline-none",
          )}
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">Add Holding</Dialog.Title>
            <button
              type="button"
              onClick={handleClose}
              className="text-muted hover:text-foreground rounded p-1 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-muted mb-1.5 block text-xs font-medium">Asset</label>
              <select
                value={form.symbol}
                onChange={(e) => setForm((f) => ({ ...f, symbol: e.target.value }))}
                className={cn(
                  "bg-background border-border w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent",
                  errors.symbol && "border-danger",
                )}
              >
                <option value="">Select an asset…</option>
                {ASSET_OPTIONS.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} — {a.name}
                  </option>
                ))}
              </select>
              {errors.symbol && (
                <p className="text-danger mt-1 text-xs">{errors.symbol}</p>
              )}
            </div>

            <div>
              <label className="text-muted mb-1.5 block text-xs font-medium">Shares / Units</label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                value={form.shares}
                onChange={(e) => setForm((f) => ({ ...f, shares: e.target.value }))}
                className={cn(
                  "font-mono-numbers bg-background border-border w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent",
                  errors.shares && "border-danger",
                )}
              />
              {errors.shares && (
                <p className="text-danger mt-1 text-xs">{errors.shares}</p>
              )}
            </div>

            <div>
              <label className="text-muted mb-1.5 block text-xs font-medium">Avg Buy Price ($)</label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                value={form.avgCost}
                onChange={(e) => setForm((f) => ({ ...f, avgCost: e.target.value }))}
                className={cn(
                  "font-mono-numbers bg-background border-border w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent",
                  errors.avgCost && "border-danger",
                )}
              />
              {errors.avgCost && (
                <p className="text-danger mt-1 text-xs">{errors.avgCost}</p>
              )}
            </div>

            {form.symbol && form.shares && form.avgCost && (
              <div className="bg-background border-border rounded-md border px-3 py-2">
                <span className="text-muted text-xs">Cost basis: </span>
                <span className="font-mono-numbers text-xs font-medium">
                  ${(parseFloat(form.shares || "0") * parseFloat(form.avgCost || "0")).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="border-border hover:bg-card-hover rounded-md border px-4 py-2 text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="bg-accent text-background rounded-md px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90"
            >
              Save Holding
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
