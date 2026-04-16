import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WidgetConfig } from "@marketpulse/shared";

interface DashboardState {
  widgets: WidgetConfig[];
  isEditing: boolean;
  setWidgets: (widgets: WidgetConfig[]) => void;
  addWidget: (widget: WidgetConfig) => void;
  removeWidget: (id: string) => void;
  updateWidget: (id: string, updates: Partial<WidgetConfig>) => void;
  setEditing: (editing: boolean) => void;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set) => ({
      widgets: [],
      isEditing: false,
      setWidgets: (widgets) => set({ widgets }),
      addWidget: (widget) => set((s) => ({ widgets: [...s.widgets, widget] })),
      removeWidget: (id) => set((s) => ({ widgets: s.widgets.filter((w) => w.id !== id) })),
      updateWidget: (id, updates) =>
        set((s) => ({
          widgets: s.widgets.map((w) => (w.id === id ? { ...w, ...updates } : w)),
        })),
      setEditing: (editing) => set({ isEditing: editing }),
    }),
    { name: "marketpulse-dashboard" },
  ),
);
