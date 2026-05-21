"use client";

import Link from "next/link";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useThemeStore } from "@/stores/theme-store";
import { ModeToggle } from "@/components/shared/mode-toggle";
import { useUiMode } from "@/hooks/use-ui-mode";

const REGION_OPTIONS = [
  { id: "global", label: "Global" },
  { id: "us", label: "United States" },
  { id: "india", label: "India" },
  { id: "europe", label: "Europe" },
  { id: "asia", label: "Asia" },
  { id: "crypto", label: "Crypto" },
] as const;

const EXPERIENCE_OPTIONS = [
  { id: "beginner", label: "New to markets" },
  { id: "intermediate", label: "Some experience" },
  { id: "advanced", label: "Experienced trader" },
] as const;

export default function SettingsPage() {
  const { mode } = useUiMode();
  const profile = trpc.user.getProfile.useQuery();
  const utils = trpc.useUtils();
  const updateProfile = trpc.user.updateProfile.useMutation({
    onSuccess: () => utils.user.getProfile.invalidate(),
  });
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  const [savedFlash, setSavedFlash] = useState(false);

  function flash() {
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  }

  async function setExperience(level: "beginner" | "intermediate" | "advanced") {
    await updateProfile.mutateAsync({ experienceLevel: level });
    flash();
  }

  async function toggleRegion(region: string) {
    const current = (profile.data?.regionFocus as string[] | undefined) ?? ["global"];
    const next = current.includes(region) ? current.filter((r) => r !== region) : [...current, region];
    if (next.length === 0) return;
    await updateProfile.mutateAsync({
      regionFocus: next as Array<"global" | "us" | "india" | "europe" | "asia" | "crypto">,
    });
    flash();
  }

  const regionFocus = (profile.data?.regionFocus as string[] | undefined) ?? ["global"];
  const experience = profile.data?.experienceLevel ?? "beginner";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-10 px-4 py-8 sm:px-6">
      <header className="flex items-start justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">Settings</p>
          <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
            Tune how MarketPulse <span className="text-gradient-up">speaks to you</span>.
          </h1>
        </div>
        {savedFlash ? (
          <span className="rounded-full border border-[var(--color-up)] bg-[rgba(78,164,106,0.12)] px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-up)]">
            ✓ Saved
          </span>
        ) : null}
      </header>

      <Section title="Reading mode" caption="Same insight record, two voices.">
        <div className="flex items-center gap-3">
          <ModeToggle initialMode={mode} />
          <p className="text-xs text-[var(--color-text-tertiary)]">
            {mode === "learn" ? "Plain English. One concept per insight." : "Raw scores, indicators, invalidation."}
          </p>
        </div>
      </Section>

      <Section title="Experience" caption="We calibrate language to your level.">
        <div className="grid gap-2 sm:grid-cols-3">
          {EXPERIENCE_OPTIONS.map((opt) => {
            const active = experience === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setExperience(opt.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${active ? "border-[var(--color-text-primary)] bg-[var(--color-raised)]" : "border-[var(--color-border-subtle)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]"}`}
              >
                <p className="font-display text-sm text-[var(--color-text-primary)]">{opt.label}</p>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Regions" caption="Affects what we surface first.">
        <div className="flex flex-wrap gap-2">
          {REGION_OPTIONS.map((r) => {
            const active = regionFocus.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => toggleRegion(r.id)}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${active ? "border-[var(--color-text-primary)] bg-[var(--color-text-primary)] text-[var(--color-canvas)]" : "border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]"}`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Appearance" caption="Dark by default. Light is tuned to feel like paper.">
        <div className="flex items-center gap-2">
          {(["dark", "light"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              className={`rounded-md border px-3 py-1.5 text-xs uppercase tracking-wider transition-colors ${theme === t ? "border-[var(--color-text-primary)] bg-[var(--color-raised)] text-[var(--color-text-primary)]" : "border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Notifications" caption="Channels, quiet hours, and per-device push.">
        <Link
          href="/settings/notifications"
          className="inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
        >
          Manage notifications →
        </Link>
      </Section>

      <Section title="Brokers" caption="Connect a broker to see real holdings.">
        <Link
          href="/settings/broker"
          className="inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90"
        >
          Manage brokers →
        </Link>
      </Section>

      <Section title="Legal" caption="The boring but important stuff.">
        <ul className="space-y-1 text-sm">
          <li><Link href="/methodology" className="underline text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">How we work →</Link></li>
          <li><Link href="/terms" className="underline text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Terms of Service →</Link></li>
          <li><Link href="/privacy" className="underline text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Privacy Policy →</Link></li>
        </ul>
      </Section>

      <Section title="Danger zone" caption="Right to erasure under DPDP Act 2023 §5(6).">
        <Link
          href="/settings/account/delete"
          className="inline-flex rounded-md border border-red-500/60 px-3 py-1.5 text-xs uppercase tracking-wider text-red-500 hover:bg-red-500/10"
        >
          Delete my account →
        </Link>
      </Section>
    </div>
  );
}

function Section({ title, caption, children }: { title: string; caption?: string; children: React.ReactNode }) {
  return (
    <section className="glass-card gradient-border rounded-2xl p-5">
      <h2 className="font-display text-xl text-[var(--color-text-primary)]">{title}</h2>
      {caption ? <p className="mt-1 text-xs text-[var(--color-text-tertiary)]">{caption}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
