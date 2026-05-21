import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { NotificationPanel } from "@/components/layout/notification-panel";
import { SiteFooter } from "@/components/shared/site-footer";
import { GradientMeshBg } from "@/components/3d/gradient-mesh-bg";
import { PageTransition } from "@/components/3d/page-transition";
import { DemoBanner } from "@/components/layout/demo-banner";
import { NewsTicker } from "@/components/layout/news-ticker";
import { AskMarketPulse } from "@/components/layout/ask-marketpulse";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen bg-[var(--color-canvas)]">
      <GradientMeshBg />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />
        <NewsTicker />
        <Header />
        <main className="relative flex-1 overflow-x-hidden">
          <PageTransition>{children}</PageTransition>
        </main>
        <SiteFooter />
      </div>
      <CommandPalette />
      <NotificationPanel />
      <AskMarketPulse />
    </div>
  );
}
