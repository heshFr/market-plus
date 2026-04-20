import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { MarketTickerRibbon } from "@/components/layout/market-ticker-ribbon";
import { CommandPalette } from "@/components/layout/command-palette";
import { NotificationPanel } from "@/components/layout/notification-panel";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <MarketTickerRibbon />
        <main className="flex-1 overflow-x-hidden p-4 lg:p-6">{children}</main>
      </div>
      <CommandPalette />
      <NotificationPanel />
    </div>
  );
}
