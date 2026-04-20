"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Newspaper, AlertTriangle, Settings, X, CheckCheck } from "lucide-react";
import { useNotificationStore } from "@/stores/notification-store";
import { cn } from "@/lib/utils";

const SAMPLE_NOTIFICATIONS = [
  {
    type: "price_alert" as const,
    severity: "high",
    title: "NVDA hit your price target",
    body: "NVIDIA crossed $950 — your alert threshold has been reached.",
    data: { symbol: "NVDA", href: "/alerts" },
  },
  {
    type: "alert_triggered" as const,
    severity: "critical",
    title: "Portfolio drawdown alert",
    body: "Your portfolio is down 5% from its 7-day high. Review your positions.",
    data: { href: "/portfolio" },
  },
  {
    type: "news_alert" as const,
    severity: "medium",
    title: "Breaking: Fed holds rates steady",
    body: "The Federal Reserve maintained rates at 5.25-5.50% following today's FOMC meeting.",
    data: { href: "/news" },
  },
  {
    type: "price_alert" as const,
    severity: "low",
    title: "BTC reclaims $70k",
    body: "Bitcoin is trading above $70,000 for the first time in 3 weeks.",
    data: { symbol: "BTC", href: "/alerts" },
  },
  {
    type: "news_alert" as const,
    severity: "medium",
    title: "AAPL earnings beat expectations",
    body: "Apple reported Q2 EPS of $1.53, beating analyst consensus of $1.43.",
    data: { href: "/news" },
  },
  {
    type: "alert_triggered" as const,
    severity: "high",
    title: "SPY volume spike detected",
    body: "S&P 500 ETF volume is 3x above the 20-day average — unusual activity.",
    data: { href: "/alerts" },
  },
  {
    type: "system" as const,
    severity: "low",
    title: "Real-time feed reconnected",
    body: "Market data stream restored after a brief interruption.",
    data: {},
  },
  {
    type: "news_alert" as const,
    severity: "low",
    title: "TSLA analyst upgrade",
    body: "Morgan Stanley raised Tesla to Overweight with a $250 price target.",
    data: { href: "/news" },
  },
];

const SEED_OFFSETS_MS = [
  2 * 60 * 1000,
  15 * 60 * 1000,
  45 * 60 * 1000,
  3 * 60 * 60 * 1000,
  6 * 60 * 60 * 1000,
  26 * 60 * 60 * 1000,
  27 * 60 * 60 * 1000,
  96 * 60 * 60 * 1000,
];

function buildSeededNotifications() {
  const now = Date.now();
  return SAMPLE_NOTIFICATIONS.map((n, i) => ({
    ...n,
    id: `seed-${i}`,
    isRead: i > 4,
    createdAt: new Date(now - (SEED_OFFSETS_MS[i] ?? SEED_OFFSETS_MS[SEED_OFFSETS_MS.length - 1]!)).toISOString(),
  }));
}

type NotificationType = "alert_triggered" | "price_alert" | "news_alert" | "system";

function NotificationIcon({ type }: { type: NotificationType }) {
  const cls = "h-4 w-4 shrink-0";
  if (type === "news_alert") return <Newspaper className={cn(cls, "text-accent")} />;
  if (type === "price_alert") return <AlertTriangle className={cn(cls, "text-warning")} />;
  if (type === "system") return <Settings className={cn(cls, "text-muted")} />;
  return <Bell className={cn(cls, "text-danger")} />;
}

function iconBg(type: NotificationType) {
  if (type === "news_alert") return "bg-accent-muted";
  if (type === "price_alert") return "bg-warning-muted";
  if (type === "system") return "bg-card-hover";
  return "bg-danger-muted";
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

type Bucket = "Just Now" | "Today" | "Yesterday" | "Earlier";

function timeBucket(iso: string): Bucket {
  const now = Date.now();
  const ms = now - new Date(iso).getTime();
  if (ms < 5 * 60 * 1000) return "Just Now";
  const dayMs = 24 * 60 * 60 * 1000;
  const nowDate = new Date(now);
  const notifDate = new Date(iso);
  const sameDay =
    nowDate.getFullYear() === notifDate.getFullYear() &&
    nowDate.getMonth() === notifDate.getMonth() &&
    nowDate.getDate() === notifDate.getDate();
  if (sameDay) return "Today";
  if (ms < 2 * dayMs) return "Yesterday";
  return "Earlier";
}

const BUCKET_ORDER: Bucket[] = ["Just Now", "Today", "Yesterday", "Earlier"];

interface StoredNotification {
  id: string;
  type: string;
  severity: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

export function NotificationPanel() {
  const router = useRouter();
  const isOpen = useNotificationStore((s) => s.isOpen);
  const notifications = useNotificationStore((s) => s.notifications) as StoredNotification[];
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setOpen = useNotificationStore((s) => s.setOpen);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);

  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || notifications.length > 0) return;
    seeded.current = true;
    const seeded_ = buildSeededNotifications();
    useNotificationStore.setState({
      notifications: seeded_,
      unreadCount: seeded_.filter((n) => !n.isRead).length,
    });
  }, [notifications.length]);

  const grouped = BUCKET_ORDER.reduce<Record<Bucket, StoredNotification[]>>(
    (acc, bucket) => ({ ...acc, [bucket]: [] }),
    { "Just Now": [], Today: [], Yesterday: [], Earlier: [] },
  );

  for (const n of notifications) {
    const bucket = timeBucket(n.createdAt);
    grouped[bucket].push(n);
  }

  const handleNotificationClick = (n: StoredNotification) => {
    markRead(n.id);
    const href = n.data?.href as string | undefined;
    if (href) {
      setOpen(false);
      router.push(href);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          <motion.aside
            key="panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="bg-card border-border fixed top-0 right-0 z-50 flex h-full w-[380px] flex-col border-l shadow-2xl"
            aria-label="Notifications"
          >
            <div className="border-border flex shrink-0 items-center gap-3 border-b px-4 py-3.5">
              <h2 className="text-foreground text-sm font-semibold">Notifications</h2>
              {unreadCount > 0 && (
                <span className="bg-danger flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
              <div className="ml-auto flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-muted hover:text-foreground flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-card-hover"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-muted hover:text-foreground rounded-md p-1.5 transition-colors hover:bg-card-hover"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
                  <div className="bg-card-hover rounded-full p-4">
                    <Bell className="text-muted h-6 w-6" />
                  </div>
                  <p className="text-foreground text-sm font-medium">All caught up</p>
                  <p className="text-muted max-w-[200px] text-xs leading-relaxed">
                    No notifications yet. Alerts and market events will appear here.
                  </p>
                </div>
              ) : (
                BUCKET_ORDER.map((bucket) => {
                  const items = grouped[bucket];
                  if (items.length === 0) return null;
                  return (
                    <div key={bucket}>
                      <div className="border-border bg-background/50 sticky top-0 border-b px-4 py-2">
                        <span className="text-muted text-[11px] font-medium tracking-wide uppercase">
                          {bucket}
                        </span>
                      </div>
                      <ul>
                        {items.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => handleNotificationClick(n)}
                              className={cn(
                                "border-border hover:bg-card-hover group flex w-full items-start gap-3 border-b px-4 py-3.5 text-left transition-colors",
                                !n.isRead && "bg-accent-muted/5",
                              )}
                            >
                              <div
                                className={cn(
                                  "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                                  iconBg(n.type as NotificationType),
                                )}
                              >
                                <NotificationIcon type={n.type as NotificationType} />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={cn(
                                      "truncate text-sm leading-snug",
                                      n.isRead ? "text-muted font-normal" : "text-foreground font-medium",
                                    )}
                                  >
                                    {n.title}
                                  </p>
                                  {!n.isRead && (
                                    <span className="bg-accent mt-1.5 h-2 w-2 shrink-0 rounded-full" />
                                  )}
                                </div>
                                <p className="text-muted mt-0.5 line-clamp-2 text-xs leading-relaxed">
                                  {n.body}
                                </p>
                                <p className="text-muted-foreground mt-1.5 text-[11px]">
                                  {formatTime(n.createdAt)}
                                </p>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
