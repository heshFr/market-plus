"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { trpc } from "@/lib/trpc";

const STEPS = ["Experience", "Markets", "Assets", "Preview"] as const;

const EXPERIENCE_OPTIONS = [
  {
    id: "beginner" as const,
    title: "New to markets",
    blurb: "I want to learn what's happening and why.",
    uiMode: "learn" as const,
  },
  {
    id: "intermediate" as const,
    title: "Some experience",
    blurb: "I've traded a bit. Plain reasoning works for me.",
    uiMode: "learn" as const,
  },
  {
    id: "advanced" as const,
    title: "Experienced trader",
    blurb: "Show me signals, indicators, raw confidence.",
    uiMode: "expert" as const,
  },
];

const REGION_OPTIONS = [
  { id: "global", label: "Global" },
  { id: "us", label: "United States" },
  { id: "india", label: "India" },
  { id: "europe", label: "Europe" },
  { id: "asia", label: "Asia" },
  { id: "crypto", label: "Crypto" },
] as const;

const REGION_TO_FILTER: Record<string, string[]> = {
  global: ["index", "macro", "commodity"],
  us: ["stock"],
  india: ["index"],
  europe: ["index"],
  asia: ["index"],
  crypto: ["crypto"],
};

type Experience = "beginner" | "intermediate" | "advanced";
type Region = (typeof REGION_OPTIONS)[number]["id"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [experience, setExperience] = useState<Experience | null>(null);
  const [regions, setRegions] = useState<Region[]>(["global"]);
  const [picked, setPicked] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const allAssets = trpc.assets.trending.useQuery({ limit: 100 });
  const filteredAssets = (allAssets.data ?? []).filter((a) => {
    if (regions.length === 0) return true;
    const allowedTypes = new Set(regions.flatMap((r) => REGION_TO_FILTER[r] ?? []));
    return allowedTypes.has(a.type);
  });

  const updateProfile = trpc.user.updateProfile.useMutation();
  const completeOnboarding = trpc.user.completeOnboarding.useMutation();

  const canNext =
    (step === 0 && experience !== null) ||
    (step === 1 && regions.length > 0) ||
    (step === 2 && picked.length >= 3) ||
    step === 3;

  function toggleRegion(r: Region) {
    setRegions((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  }

  function togglePick(symbol: string) {
    setPicked((prev) => {
      if (prev.includes(symbol)) return prev.filter((s) => s !== symbol);
      if (prev.length >= 10) return prev;
      return [...prev, symbol];
    });
  }

  async function next() {
    if (step === 0 && experience) {
      const choice = EXPERIENCE_OPTIONS.find((o) => o.id === experience)!;
      await updateProfile.mutateAsync({ experienceLevel: experience, uiMode: choice.uiMode });
    }
    if (step === 1) {
      await updateProfile.mutateAsync({ regionFocus: regions });
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  async function finish() {
    setSubmitting(true);
    try {
      await completeOnboarding.mutateAsync();
      router.push("/dashboard");
    } catch {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-10">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg text-text-primary">
            <span aria-hidden>◆</span>
            MarketPulse
          </div>
          <Link href="/dashboard" className="text-xs uppercase tracking-wider text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]">
            Skip
          </Link>
        </header>

        <div className="mb-8">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </p>
          <div className="mt-3 flex gap-1.5">
            {STEPS.map((label, i) => (
              <div
                key={label}
                className={`h-0.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-[var(--color-text-primary)]" : "bg-[var(--color-border-subtle)]"}`}
              />
            ))}
          </div>
        </div>

        {step === 0 ? <ExperienceStep value={experience} onChange={setExperience} /> : null}
        {step === 1 ? <RegionStep value={regions} onToggle={toggleRegion} /> : null}
        {step === 2 ? <AssetsStep options={filteredAssets} picked={picked} onToggle={togglePick} /> : null}
        {step === 3 ? <PreviewStep symbols={picked} /> : null}

        <div className="mt-10 flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-6">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className={`text-sm uppercase tracking-wider transition-colors ${step === 0 ? "text-[var(--color-text-tertiary)] opacity-40" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
          >
            ← Back
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={next}
              disabled={!canNext}
              className={`rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-5 py-2 text-sm font-medium uppercase tracking-wider text-[var(--color-canvas)] transition-opacity ${canNext ? "hover:opacity-90" : "opacity-40 cursor-not-allowed"}`}
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              disabled={submitting}
              className="rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-5 py-2 text-sm font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Loading…" : "Open MarketPulse"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ExperienceStep({ value, onChange }: { value: Experience | null; onChange: (v: Experience) => void }) {
  return (
    <section>
      <h1 className="font-display text-3xl text-[var(--color-text-primary)]">What do you already know?</h1>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
        We'll calibrate the depth of every explanation. You can switch any time.
      </p>
      <div className="mt-6 grid gap-3">
        {EXPERIENCE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`text-left rounded-lg border p-4 transition-colors ${active ? "border-[var(--color-text-primary)] bg-[var(--color-raised)]" : "border-[var(--color-border-subtle)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]"}`}
            >
              <p className="font-display text-lg text-[var(--color-text-primary)]">{opt.title}</p>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{opt.blurb}</p>
              <p className="mt-2 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                Default mode: {opt.uiMode}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function RegionStep({ value, onToggle }: { value: Region[]; onToggle: (r: Region) => void }) {
  return (
    <section>
      <h1 className="font-display text-3xl text-[var(--color-text-primary)]">Which markets matter to you?</h1>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Pick one or more. Affects what we surface first.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {REGION_OPTIONS.map((r) => {
          const active = value.includes(r.id);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onToggle(r.id)}
              className={`rounded-full border px-4 py-2 text-sm transition-colors ${active ? "border-[var(--color-text-primary)] bg-[var(--color-text-primary)] text-[var(--color-canvas)]" : "border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]"}`}
            >
              {r.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function AssetsStep({
  options,
  picked,
  onToggle,
}: {
  options: Array<{ symbol: string; name: string; type: string }>;
  picked: string[];
  onToggle: (sym: string) => void;
}) {
  return (
    <section>
      <h1 className="font-display text-3xl text-[var(--color-text-primary)]">Pick a few to watch</h1>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
        Choose 3 to 10. We'll generate insights when world events touch any of them.
        Picked {picked.length}.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.slice(0, 60).map((a) => {
          const active = picked.includes(a.symbol);
          return (
            <button
              key={a.symbol}
              type="button"
              onClick={() => onToggle(a.symbol)}
              className={`text-left rounded-md border p-3 transition-colors ${active ? "border-[var(--color-text-primary)] bg-[var(--color-raised)]" : "border-[var(--color-border-subtle)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]"}`}
            >
              <p className="font-mono-numbers text-sm text-[var(--color-text-primary)]">{a.symbol}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] truncate">
                {a.name}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PreviewStep({ symbols }: { symbols: string[] }) {
  const sample = trpc.events.feed.useQuery({ limit: 6 });
  const events = (sample.data ?? []).filter((e) =>
    e.insights.some((i) => symbols.includes(i.symbol)),
  );
  const display = events.length > 0 ? events.slice(0, 1) : (sample.data ?? []).slice(0, 1);

  return (
    <section>
      <h1 className="font-display text-3xl text-[var(--color-text-primary)]">Ready.</h1>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
        Here's the kind of insight you'll see when an event touches your watchlist.
      </p>
      <div className="mt-6 space-y-3">
        {display.map((event) => {
          const ins = event.insights[0];
          return (
            <div key={event.id} className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                {events.length === 0 ? "Recent example" : "Just happened"} · {event.source}
              </p>
              <h2 className="font-display text-xl text-[var(--color-text-primary)] mt-1">{event.title}</h2>
              {ins?.explanationBeginner ? (
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {ins.explanationBeginner}
                </p>
              ) : null}
              <p className="mt-3 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                Not advice. Educational.
              </p>
            </div>
          );
        })}
        {display.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--color-border-subtle)] p-6 text-center text-sm text-[var(--color-text-tertiary)]">
            Listening for the next event…
          </div>
        ) : null}
      </div>
    </section>
  );
}
