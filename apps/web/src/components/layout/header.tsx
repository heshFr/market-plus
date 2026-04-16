"use client";
import { Bell, Command, Moon, Search, Sun } from "lucide-react";
import { useThemeStore } from "@/stores/theme-store";
import { useNotificationStore } from "@/stores/notification-store";
import { useCommandPalette } from "@/hooks/use-command-palette";
import { PulseIndicator } from "@/components/shared/pulse-indicator";
import { cn } from "@/lib/utils";

export function Header() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setNotificationOpen = useNotificationStore((s) => s.setOpen);
  const openPalette = useCommandPalette((s) => s.open);

  return (
    <header className="border-border bg-background/70 flex h-14 items-center gap-3 border-b px-4 backdrop-blur-md">
      <button
        type="button"
        onClick={openPalette}
        className={cn(
          "border-border bg-card/60 text-muted hover:text-foreground hover:bg-card",
          "flex max-w-md flex-1 items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors",
        )}
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Search assets, news, insights…</span>
        <kbd className="bg-card border-border text-muted hidden items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] sm:flex">
          <Command className="h-3 w-3" />K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        <span className="text-muted hidden items-center gap-1.5 text-xs sm:inline-flex">
          <PulseIndicator color="green" />
          Live
        </span>

        <button
          type="button"
          onClick={toggleTheme}
          className="text-muted hover:text-foreground hover:bg-card rounded-md p-2 transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => setNotificationOpen(true)}
          className="text-muted hover:text-foreground hover:bg-card relative rounded-md p-2 transition-colors"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="bg-danger absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
