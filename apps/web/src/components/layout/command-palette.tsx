"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  LayoutDashboard,
  Newspaper,
  Sparkles,
  Bell,
  Briefcase,
  Settings,
  TrendingUp,
  Sun,
  Moon,
  BellOff,
  Clock,
  ChevronRight,
  Bitcoin,
  DollarSign,
  BarChart2,
} from "lucide-react";
import { useCommandPalette } from "@/hooks/use-command-palette";
import { useThemeStore } from "@/stores/theme-store";
import { useNotificationStore } from "@/stores/notification-store";

type ItemKind = "asset" | "page" | "action";

interface CommandItem {
  id: string;
  label: string;
  kind: ItemKind;
  icon: React.ReactNode;
  shortcut?: string;
  href?: string;
  action?: () => void;
  keywords?: string[];
}

const PAGES: CommandItem[] = [
  {
    id: "page-dashboard",
    label: "Dashboard",
    kind: "page",
    icon: <LayoutDashboard className="h-4 w-4" />,
    href: "/dashboard",
    shortcut: "G D",
  },
  {
    id: "page-news",
    label: "News",
    kind: "page",
    icon: <Newspaper className="h-4 w-4" />,
    href: "/news",
    shortcut: "G N",
  },
  {
    id: "page-insights",
    label: "AI Insights",
    kind: "page",
    icon: <Sparkles className="h-4 w-4" />,
    href: "/insights",
    shortcut: "G I",
  },
  {
    id: "page-alerts",
    label: "Alerts",
    kind: "page",
    icon: <Bell className="h-4 w-4" />,
    href: "/alerts",
    shortcut: "G A",
  },
  {
    id: "page-portfolio",
    label: "Portfolio",
    kind: "page",
    icon: <Briefcase className="h-4 w-4" />,
    href: "/portfolio",
    shortcut: "G P",
  },
  {
    id: "page-settings",
    label: "Settings",
    kind: "page",
    icon: <Settings className="h-4 w-4" />,
    href: "/settings",
    shortcut: "G S",
  },
];

const ASSETS: CommandItem[] = [
  { id: "asset-AAPL", label: "Apple Inc. (AAPL)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/AAPL", keywords: ["apple", "aapl", "stock"] },
  { id: "asset-MSFT", label: "Microsoft (MSFT)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/MSFT", keywords: ["microsoft", "msft", "stock"] },
  { id: "asset-GOOGL", label: "Alphabet (GOOGL)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/GOOGL", keywords: ["google", "alphabet", "googl"] },
  { id: "asset-AMZN", label: "Amazon (AMZN)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/AMZN", keywords: ["amazon", "amzn"] },
  { id: "asset-TSLA", label: "Tesla (TSLA)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/TSLA", keywords: ["tesla", "tsla", "ev"] },
  { id: "asset-NVDA", label: "NVIDIA (NVDA)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/NVDA", keywords: ["nvidia", "nvda", "gpu", "ai"] },
  { id: "asset-META", label: "Meta Platforms (META)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/META", keywords: ["meta", "facebook", "instagram"] },
  { id: "asset-NFLX", label: "Netflix (NFLX)", kind: "asset", icon: <BarChart2 className="h-4 w-4" />, href: "/asset/NFLX", keywords: ["netflix", "nflx", "streaming"] },
  { id: "asset-SPY", label: "S&P 500 ETF (SPY)", kind: "asset", icon: <TrendingUp className="h-4 w-4" />, href: "/asset/SPY", keywords: ["spy", "sp500", "etf", "index"] },
  { id: "asset-QQQ", label: "Nasdaq 100 ETF (QQQ)", kind: "asset", icon: <TrendingUp className="h-4 w-4" />, href: "/asset/QQQ", keywords: ["qqq", "nasdaq", "etf", "index"] },
  { id: "asset-BTC", label: "Bitcoin (BTC)", kind: "asset", icon: <Bitcoin className="h-4 w-4" />, href: "/asset/BTC", keywords: ["bitcoin", "btc", "crypto"] },
  { id: "asset-ETH", label: "Ethereum (ETH)", kind: "asset", icon: <Bitcoin className="h-4 w-4" />, href: "/asset/ETH", keywords: ["ethereum", "eth", "crypto"] },
  { id: "asset-SOL", label: "Solana (SOL)", kind: "asset", icon: <Bitcoin className="h-4 w-4" />, href: "/asset/SOL", keywords: ["solana", "sol", "crypto"] },
  { id: "asset-EURUSD", label: "EUR/USD", kind: "asset", icon: <DollarSign className="h-4 w-4" />, href: "/asset/EURUSD", keywords: ["eurusd", "euro", "forex", "fx"] },
  { id: "asset-GBPUSD", label: "GBP/USD", kind: "asset", icon: <DollarSign className="h-4 w-4" />, href: "/asset/GBPUSD", keywords: ["gbpusd", "pound", "forex", "fx"] },
  { id: "asset-USDJPY", label: "USD/JPY", kind: "asset", icon: <DollarSign className="h-4 w-4" />, href: "/asset/USDJPY", keywords: ["usdjpy", "yen", "forex", "fx"] },
];

const RECENT_KEY = "mp-cmd-recent";
const MAX_RECENT = 5;

function loadRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveRecent(id: string) {
  const prev = loadRecent().filter((r) => r !== id);
  const next = [id, ...prev].slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

const ALL_ITEMS = [...PAGES, ...ASSETS];

export function CommandPalette() {
  const router = useRouter();
  const isOpen = useCommandPalette((s) => s.isOpen);
  const close = useCommandPalette((s) => s.close);
  const toggle = useCommandPalette((s) => s.toggle);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const markAllRead = useNotificationStore((s) => s.markAllRead);

  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setRecentIds(loadRecent());
  }, [isOpen]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggle]);

  const handleSelect = useCallback(
    (item: CommandItem) => {
      saveRecent(item.id);
      setRecentIds(loadRecent());
      close();
      setQuery("");
      if (item.href) {
        router.push(item.href);
      } else if (item.action) {
        item.action();
      }
    },
    [close, router],
  );

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      close();
      setQuery("");
    }
  };

  const actions: CommandItem[] = [
    {
      id: "action-toggle-theme",
      label: theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
      kind: "action",
      icon: theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
      action: toggleTheme,
    },
    {
      id: "action-clear-notifications",
      label: "Clear All Notifications",
      kind: "action",
      icon: <BellOff className="h-4 w-4" />,
      action: markAllRead,
    },
  ];

  const recentItems = recentIds
    .map((id) => ALL_ITEMS.find((item) => item.id === id))
    .filter((item): item is CommandItem => item !== undefined);

  return (
    <Dialog.Root open={isOpen} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[20%] left-1/2 z-50 w-full max-w-xl -translate-x-1/2 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-top-[2%] data-[state=open]:slide-in-from-top-[2%]"
        >
          <Dialog.Title className="sr-only">Command Palette</Dialog.Title>
          <Command
            className="bg-card border-border overflow-hidden rounded-xl border shadow-2xl"
            loop
            shouldFilter={true}
            filter={(value, search) => {
              if (!search) return 1;
              const s = search.toLowerCase();
              const item = ALL_ITEMS.find((i) => i.id === value) ?? actions.find((i) => i.id === value);
              if (!item) return 0;
              const haystack = [item.label, ...(item.keywords ?? [])].join(" ").toLowerCase();
              return haystack.includes(s) ? 1 : 0;
            }}
          >
            <div className="border-border flex items-center gap-2 border-b px-4 py-3">
              <Search className="text-muted h-4 w-4 shrink-0" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search assets, pages, actions..."
                className="text-foreground placeholder:text-muted min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-muted hover:text-foreground text-xs transition-colors"
                >
                  Clear
                </button>
              )}
              <kbd className="border-border text-muted hidden items-center rounded border px-1.5 py-0.5 text-[10px] sm:flex">
                Esc
              </kbd>
            </div>

            <Command.List className="max-h-[360px] overflow-y-auto p-2">
              <Command.Empty className="text-muted py-8 text-center text-sm">
                No results found.
              </Command.Empty>

              {!query && recentItems.length > 0 && (
                <Command.Group
                  heading={
                    <span className="text-muted flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium tracking-wide uppercase">
                      <Clock className="h-3 w-3" />
                      Recent
                    </span>
                  }
                >
                  {recentItems.map((item) => (
                    <PaletteItem key={item.id} item={item} onSelect={handleSelect} />
                  ))}
                </Command.Group>
              )}

              <Command.Group
                heading={
                  <span className="text-muted px-2 py-1.5 text-[11px] font-medium tracking-wide uppercase">
                    Pages
                  </span>
                }
              >
                {PAGES.map((item) => (
                  <PaletteItem key={item.id} item={item} onSelect={handleSelect} />
                ))}
              </Command.Group>

              <Command.Group
                heading={
                  <span className="text-muted px-2 py-1.5 text-[11px] font-medium tracking-wide uppercase">
                    Assets
                  </span>
                }
              >
                {ASSETS.map((item) => (
                  <PaletteItem key={item.id} item={item} onSelect={handleSelect} />
                ))}
              </Command.Group>

              <Command.Group
                heading={
                  <span className="text-muted px-2 py-1.5 text-[11px] font-medium tracking-wide uppercase">
                    Actions
                  </span>
                }
              >
                {actions.map((item) => (
                  <PaletteItem key={item.id} item={item} onSelect={handleSelect} />
                ))}
              </Command.Group>
            </Command.List>

            <div className="border-border text-muted flex items-center gap-4 border-t px-4 py-2 text-[11px]">
              <span className="flex items-center gap-1">
                <kbd className="border-border rounded border px-1 py-0.5">↑↓</kbd>
                navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className="border-border rounded border px-1 py-0.5">↵</kbd>
                select
              </span>
              <span className="flex items-center gap-1">
                <kbd className="border-border rounded border px-1 py-0.5">Esc</kbd>
                close
              </span>
            </div>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PaletteItem({
  item,
  onSelect,
}: {
  item: CommandItem;
  onSelect: (item: CommandItem) => void;
}) {
  return (
    <Command.Item
      key={item.id}
      value={item.id}
      onSelect={() => onSelect(item)}
      className="hover:bg-card-hover data-[selected=true]:bg-card-hover text-foreground flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors outline-none"
    >
      <span className="text-muted shrink-0">{item.icon}</span>
      <span className="flex-1 truncate">{item.label}</span>
      {item.shortcut && (
        <span className="text-muted flex shrink-0 items-center gap-0.5 text-[10px]">
          {item.shortcut.split(" ").map((key, i) => (
            <kbd key={i} className="border-border rounded border px-1 py-0.5">
              {key}
            </kbd>
          ))}
        </span>
      )}
      {item.kind === "asset" && (
        <ChevronRight className="text-muted h-3 w-3 shrink-0" />
      )}
    </Command.Item>
  );
}
