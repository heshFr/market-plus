"use client";
import { useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import * as Select from "@radix-ui/react-select";
import * as Dialog from "@radix-ui/react-dialog";
import {
  User,
  Palette,
  Bell,
  LayoutDashboard,
  Globe,
  TriangleAlert,
  Trash2,
  ChevronDown,
  Check,
  X,
  Sun,
  Moon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";

const TIMEZONES = [
  { value: "UTC", label: "UTC" },
  { value: "America/New_York", label: "Eastern Time (ET)" },
  { value: "America/Chicago", label: "Central Time (CT)" },
  { value: "America/Denver", label: "Mountain Time (MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
  { value: "America/Anchorage", label: "Alaska Time (AKT)" },
  { value: "America/Honolulu", label: "Hawaii Time (HT)" },
  { value: "America/Sao_Paulo", label: "Brasilia Time (BRT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Central European Time (CET)" },
  { value: "Europe/Paris", label: "Paris (CET)" },
  { value: "Europe/Moscow", label: "Moscow Time (MSK)" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (GST)" },
  { value: "Asia/Kolkata", label: "India Standard Time (IST)" },
  { value: "Asia/Singapore", label: "Singapore Time (SGT)" },
  { value: "Asia/Tokyo", label: "Japan Standard Time (JST)" },
  { value: "Asia/Shanghai", label: "China Standard Time (CST)" },
  { value: "Australia/Sydney", label: "Australian Eastern Time (AEST)" },
];

const NOTIFICATION_TYPES = [
  { id: "price_alerts", label: "Price Alerts" },
  { id: "news", label: "News" },
  { id: "ai_insights", label: "AI Insights" },
  { id: "system", label: "System" },
] as const;

type NotificationType = (typeof NOTIFICATION_TYPES)[number]["id"];
type NotificationChannel = "in_app" | "email" | "push";

const NOTIFICATION_CHANNELS: { id: NotificationChannel; label: string }[] = [
  { id: "in_app", label: "In-App" },
  { id: "email", label: "Email" },
  { id: "push", label: "Push" },
];

type NotificationMatrix = Record<NotificationType, Record<NotificationChannel, boolean>>;

const DEFAULT_NOTIFICATION_MATRIX: NotificationMatrix = {
  price_alerts: { in_app: true, email: true, push: true },
  news: { in_app: true, email: false, push: false },
  ai_insights: { in_app: true, email: true, push: false },
  system: { in_app: true, email: true, push: false },
};

interface SavedLayout {
  id: string;
  name: string;
  widgetCount: number;
  createdAt: string;
}

const INITIAL_LAYOUTS: SavedLayout[] = [
  { id: "l1", name: "Swing Trader", widgetCount: 6, createdAt: "2024-11-10" },
  { id: "l2", name: "Crypto Focus", widgetCount: 5, createdAt: "2024-12-01" },
  { id: "l3", name: "Macro Overview", widgetCount: 8, createdAt: "2025-01-15" },
];

type FontSize = "small" | "medium" | "large";

function SectionCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-border bg-card rounded-xl border p-6", className)}>
      {children}
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="bg-accent-muted text-accent mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <h2 className="text-sm font-semibold leading-none">{title}</h2>
        {description && <p className="text-muted mt-1 text-xs">{description}</p>}
      </div>
    </div>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
      <label className="text-muted text-xs font-medium">{label}</label>
      <div className="sm:w-64">{children}</div>
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  readOnly,
}: {
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      placeholder={placeholder}
      readOnly={readOnly}
      className={cn(
        "border-border bg-background text-foreground placeholder:text-muted w-full rounded-lg border px-3 py-2 text-sm focus:outline-none",
        readOnly
          ? "text-muted cursor-default select-none"
          : "focus:border-accent transition-colors",
      )}
    />
  );
}

function SettingsSwitch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      className={cn(
        "relative h-5 w-9 cursor-pointer rounded-full transition-colors focus:outline-none",
        checked ? "bg-accent" : "bg-card-hover border-border border",
      )}
    >
      <Switch.Thumb
        className={cn(
          "block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-4.5" : "translate-x-0.5",
        )}
      />
    </Switch.Root>
  );
}

export default function SettingsPage() {
  const { theme, setTheme } = useThemeStore();

  const [displayName, setDisplayName] = useState("Hetesh Vichare");
  const [fontSize, setFontSize] = useState<FontSize>("medium");
  const [notifications, setNotifications] = useState<NotificationMatrix>(
    DEFAULT_NOTIFICATION_MATRIX,
  );
  const [layouts, setLayouts] = useState<SavedLayout[]>(INITIAL_LAYOUTS);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  function toggleNotification(type: NotificationType, channel: NotificationChannel) {
    setNotifications((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [channel]: !prev[type][channel],
      },
    }));
  }

  function deleteLayout(id: string) {
    setLayouts((prev) => prev.filter((l) => l.id !== id));
  }

  function resetLayouts() {
    setLayouts(INITIAL_LAYOUTS);
  }

  const fontSizeOptions: { value: FontSize; label: string }[] = [
    { value: "small", label: "Small" },
    { value: "medium", label: "Medium" },
    { value: "large", label: "Large" },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted mt-1 text-sm">Manage your account and application preferences.</p>
      </div>

      {/* Profile */}
      <SectionCard>
        <SectionHeader
          icon={User}
          title="Profile"
          description="Your public identity on MarketPulse."
        />
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="bg-accent-muted text-accent flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold">
              {displayName
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium leading-none">{displayName || "No name set"}</p>
              <p className="text-muted mt-1 text-xs">heteshvichare927@gmail.com</p>
            </div>
          </div>
          <div className="border-border border-t pt-4 space-y-3">
            <FieldRow label="Display Name">
              <TextInput
                value={displayName}
                onChange={setDisplayName}
                placeholder="Your name"
              />
            </FieldRow>
            <FieldRow label="Email">
              <TextInput value="heteshvichare927@gmail.com" readOnly />
            </FieldRow>
          </div>
        </div>
      </SectionCard>

      {/* Appearance */}
      <SectionCard>
        <SectionHeader
          icon={Palette}
          title="Appearance"
          description="Customize how MarketPulse looks."
        />
        <div className="space-y-4">
          <FieldRow label="Theme">
            <div className="flex gap-2">
              {(["light", "dark"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors",
                    theme === t
                      ? "border-accent bg-accent-muted text-accent"
                      : "border-border text-muted hover:text-foreground hover:bg-card-hover",
                  )}
                >
                  {t === "light" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {t === "light" ? "Light" : "Dark"}
                </button>
              ))}
            </div>
          </FieldRow>
          <FieldRow label="Font Size">
            <div className="flex gap-2">
              {fontSizeOptions.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFontSize(value)}
                  className={cn(
                    "flex flex-1 items-center justify-center rounded-lg border py-2 text-xs font-medium transition-colors",
                    fontSize === value
                      ? "border-accent bg-accent-muted text-accent"
                      : "border-border text-muted hover:text-foreground hover:bg-card-hover",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </FieldRow>
        </div>
      </SectionCard>

      {/* Notifications */}
      <SectionCard>
        <SectionHeader
          icon={Bell}
          title="Notifications"
          description="Choose where you receive each type of notification."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-muted pb-3 text-left font-medium">Type</th>
                {NOTIFICATION_CHANNELS.map((ch) => (
                  <th key={ch.id} className="text-muted pb-3 text-center font-medium">
                    {ch.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {NOTIFICATION_TYPES.map((type) => (
                <tr key={type.id}>
                  <td className="py-3 pr-4 text-sm font-medium">{type.label}</td>
                  {NOTIFICATION_CHANNELS.map((ch) => (
                    <td key={ch.id} className="py-3 text-center">
                      <div className="flex justify-center">
                        <SettingsSwitch
                          checked={notifications[type.id][ch.id]}
                          onCheckedChange={() => toggleNotification(type.id, ch.id)}
                          label={`${type.label} via ${ch.label}`}
                        />
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Dashboard */}
      <SectionCard>
        <SectionHeader
          icon={LayoutDashboard}
          title="Dashboard"
          description="Manage your saved layout presets."
        />
        <div className="space-y-2">
          {layouts.length === 0 ? (
            <p className="text-muted py-4 text-center text-sm">No saved layouts.</p>
          ) : (
            layouts.map((layout) => (
              <div
                key={layout.id}
                className="border-border bg-background flex items-center justify-between rounded-lg border px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium">{layout.name}</p>
                  <p className="text-muted mt-0.5 text-xs">
                    {layout.widgetCount} widgets &middot; saved {layout.createdAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteLayout(layout.id)}
                  className="text-muted hover:text-danger rounded p-1.5 transition-colors"
                  aria-label={`Delete ${layout.name} layout`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="mt-4">
          <button
            type="button"
            onClick={resetLayouts}
            className="border-border text-muted hover:text-foreground hover:bg-card-hover rounded-lg border px-4 py-2 text-xs font-medium transition-colors"
          >
            Reset to Default
          </button>
        </div>
      </SectionCard>

      {/* Timezone */}
      <SectionCard>
        <SectionHeader
          icon={Globe}
          title="Timezone"
          description="All timestamps and market hours are shown in this timezone."
        />
        <FieldRow label="Timezone">
          <Select.Root value={timezone} onValueChange={setTimezone}>
            <Select.Trigger
              className={cn(
                "border-border bg-background text-foreground flex w-full items-center justify-between rounded-lg border px-3 py-2 text-sm",
                "hover:border-border-hover focus:border-accent focus:outline-none transition-colors",
              )}
            >
              <Select.Value />
              <Select.Icon>
                <ChevronDown className="text-muted h-4 w-4" />
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content
                className="border-border bg-card z-50 max-h-72 overflow-auto rounded-lg border p-1 shadow-lg"
                position="popper"
                sideOffset={4}
              >
                <Select.Viewport>
                  {TIMEZONES.map((tz) => (
                    <Select.Item
                      key={tz.value}
                      value={tz.value}
                      className={cn(
                        "text-foreground flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none",
                        "hover:bg-card-hover data-[highlighted]:bg-card-hover",
                      )}
                    >
                      <Select.ItemText>{tz.label}</Select.ItemText>
                      <Select.ItemIndicator className="ml-auto">
                        <Check className="text-accent h-3.5 w-3.5" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </FieldRow>
      </SectionCard>

      {/* Danger Zone */}
      <SectionCard className="border-danger/30">
        <SectionHeader
          icon={TriangleAlert}
          title="Danger Zone"
          description="Irreversible actions. Please proceed carefully."
        />
        <div className="bg-danger-muted border-danger/20 flex items-center justify-between rounded-lg border px-4 py-3">
          <div>
            <p className="text-sm font-medium">Delete Account</p>
            <p className="text-muted mt-0.5 text-xs">
              Permanently delete your account and all associated data.
            </p>
          </div>
          <Dialog.Root open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="bg-danger/10 text-danger hover:bg-danger/20 ml-4 shrink-0 rounded-lg px-4 py-2 text-xs font-medium transition-colors"
              >
                Delete Account
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
              <Dialog.Content
                className={cn(
                  "border-border bg-card fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border p-6 shadow-xl",
                  "focus:outline-none",
                )}
              >
                <div className="mb-4 flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="bg-danger-muted text-danger flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                      <TriangleAlert className="h-4 w-4" />
                    </div>
                    <Dialog.Title className="text-base font-semibold">
                      Delete Account
                    </Dialog.Title>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="text-muted hover:text-foreground rounded p-1 transition-colors"
                      aria-label="Close"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <Dialog.Description className="text-muted mb-5 text-sm leading-relaxed">
                  This action is permanent and cannot be undone. All your data — portfolios, alerts,
                  saved layouts, and settings — will be deleted. Type{" "}
                  <span className="text-danger font-medium">DELETE</span> to confirm.
                </Dialog.Description>

                <div className="mb-5">
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE to confirm"
                    className="border-border bg-background text-foreground placeholder:text-muted w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:border-danger transition-colors"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmText("")}
                      className="border-border text-muted hover:text-foreground hover:bg-card-hover rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
                    >
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    disabled={deleteConfirmText !== "DELETE"}
                    className={cn(
                      "rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                      deleteConfirmText === "DELETE"
                        ? "bg-danger text-white hover:opacity-90"
                        : "bg-danger/30 text-danger/50 cursor-not-allowed",
                    )}
                  >
                    Delete Account
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </SectionCard>
    </div>
  );
}
