import { NotificationPrefsForm } from "@/components/settings/notification-prefs-form";
import { PushPermissionButton } from "@/components/settings/push-permission-button";

export default function NotificationSettingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      <header>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">Settings</p>
        <h1 className="mt-2 font-display text-4xl text-[var(--color-text-primary)]">Notifications</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--color-text-secondary)]">
          MarketPulse caps push at 8 per day and 3 per asset. Pre-market and end-of-day digests collapse the rest.
          You decide which channels carry which messages, and when to stay quiet.
        </p>
      </header>

      <section className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <h2 className="font-display text-xl text-[var(--color-text-primary)]">Browser push</h2>
        <p className="mt-1 text-xs text-[var(--color-text-tertiary)]">Per-device. Subscribe once on each browser you want.</p>
        <div className="mt-4">
          <PushPermissionButton />
        </div>
      </section>

      <NotificationPrefsForm />
    </div>
  );
}
