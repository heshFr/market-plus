"use client";
import { forwardRef } from "react";
import { GripVertical, Settings2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/stores/dashboard-store";

interface WidgetContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  widgetId: string;
  title: string;
  subtitle?: string;
  onSettings?: () => void;
  children: React.ReactNode;
}

export const WidgetContainer = forwardRef<HTMLDivElement, WidgetContainerProps>(
  function WidgetContainer(
    { widgetId, title, subtitle, onSettings, children, className, style, ...rest },
    ref,
  ) {
    const isEditing = useDashboardStore((s) => s.isEditing);
    const removeWidget = useDashboardStore((s) => s.removeWidget);

    return (
      <div
        ref={ref}
        style={style}
        className={cn(
          "border-border bg-card flex h-full flex-col overflow-hidden rounded-xl border",
          isEditing && "ring-accent/40 ring-2",
          className,
        )}
        {...rest}
      >
        <div className="border-border bg-card-hover/40 flex items-center gap-2 border-b px-3 py-2">
          {isEditing && (
            <button
              type="button"
              className="widget-drag-handle text-muted hover:text-foreground cursor-grab active:cursor-grabbing"
              aria-label="Drag widget"
            >
              <GripVertical className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{title}</div>
            {subtitle && <div className="text-muted truncate text-[11px]">{subtitle}</div>}
          </div>
          {onSettings && (
            <button
              type="button"
              onClick={onSettings}
              className="text-muted hover:text-foreground rounded p-1 transition-colors"
              aria-label="Widget settings"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          )}
          {isEditing && (
            <button
              type="button"
              onClick={() => removeWidget(widgetId)}
              className="text-muted hover:text-danger rounded p-1 transition-colors"
              aria-label="Remove widget"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>
      </div>
    );
  },
);
