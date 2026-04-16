"use client";
import { useEffect } from "react";
import { useDashboardStore } from "@/stores/dashboard-store";
import { LAYOUT_TEMPLATES } from "@marketpulse/shared";
import { WidgetGrid } from "@/components/dashboard/widget-grid";

export default function DashboardPage() {
  const widgets = useDashboardStore((s) => s.widgets);
  const setWidgets = useDashboardStore((s) => s.setWidgets);

  useEffect(() => {
    if (widgets.length === 0) {
      const template = LAYOUT_TEMPLATES.swing_trader.widgets.map((w, i) => ({
        ...w,
        id: `${w.type}-${i}`,
      }));
      setWidgets(template);
    }
  }, [widgets.length, setWidgets]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted text-sm">Live markets, news, and AI signals.</p>
      </div>
      <WidgetGrid />
    </div>
  );
}
