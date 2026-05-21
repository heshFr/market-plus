"use client";

import { Star } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function WatchlistStar({ symbol, size = 14 }: { symbol: string; size?: number }) {
  const watchlist = trpc.watchlists.default.useQuery();
  const utils = trpc.useUtils();
  const toggle = trpc.watchlists.toggleSymbol.useMutation({
    onSuccess: () => utils.watchlists.default.invalidate(),
  });

  const inList = !!watchlist.data?.items.some((i) => i.symbol === symbol);

  return (
    <button
      type="button"
      title={inList ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        toggle.mutate({ symbol });
      }}
      disabled={toggle.isPending}
      className={`inline-flex items-center justify-center rounded-md p-1 transition-colors ${inList ? "text-[var(--color-neutral)]" : "text-[var(--color-text-tertiary)] hover:text-[var(--color-neutral)]"}`}
    >
      <Star className="transition-transform" size={size} fill={inList ? "currentColor" : "none"} strokeWidth={1.6} />
    </button>
  );
}
