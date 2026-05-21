"use client";

import { useEffect, useState } from "react";

interface BriefingIntroProps {
  events24h: number | undefined;
  insights24h: number | undefined;
  displayName: string | null | undefined;
}

const IST_OFFSET_MIN = 330;

function istNow(): Date {
  const n = new Date();
  return new Date(n.getTime() + IST_OFFSET_MIN * 60_000 - n.getTimezoneOffset() * 60_000);
}

function sessionPhrase(): { headline: string; sub: string; phase: "premarket" | "live" | "post" | "off" } {
  const ist = istNow();
  const hr = ist.getUTCHours();
  const day = ist.getUTCDay(); // 0 = Sunday
  if (day === 0 || day === 6) {
    return {
      headline: "Markets are closed.",
      sub: "Weekend brief — recap the last session, prepare for Monday.",
      phase: "off",
    };
  }
  if (hr < 7) return { headline: "The street is still asleep.", sub: "Quiet hours — overnight context.", phase: "off" };
  if (hr < 9) return { headline: "Pre-market.", sub: "Set the day's lens before the bell.", phase: "premarket" };
  if (hr < 16) return { headline: "Live session.", sub: "Watch how the morning's calls are playing out.", phase: "live" };
  if (hr < 20) return { headline: "Market closed.", sub: "EOD recap — what landed, what missed.", phase: "post" };
  return { headline: "Off hours.", sub: "Track-record updates run overnight.", phase: "off" };
}

// Server-safe initial state — neutral copy that matches whichever hour the
// SSR landed in, so the first paint is identical on server and client. The
// useEffect below upgrades it to the live phrase immediately after mount.
const INITIAL_PHRASE: ReturnType<typeof sessionPhrase> = {
  headline: "Today's briefing.",
  sub: "Loading session…",
  phase: "off",
};

export function BriefingIntro({ events24h, insights24h, displayName }: BriefingIntroProps) {
  const [phrase, setPhrase] = useState(INITIAL_PHRASE);
  const [date, setDate] = useState<string>("");
  useEffect(() => {
    setPhrase(sessionPhrase());
    setDate(
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
    const i = setInterval(() => setPhrase(sessionPhrase()), 60_000);
    return () => clearInterval(i);
  }, []);

  const phaseColor: Record<typeof phrase.phase, string> = {
    premarket: "var(--color-neutral)",
    live: "var(--color-up)",
    post: "var(--color-text-secondary)",
    off: "var(--color-text-tertiary)",
  };

  return (
    <section className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
      <div>
        <div className="flex items-center gap-3">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ background: phaseColor[phrase.phase] }}
          />
          <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
            <span style={{ color: phaseColor[phrase.phase] }}>{phrase.phase.toUpperCase()}</span> · {date}
          </p>
        </div>
        <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)] sm:text-6xl">
          {phrase.headline}
        </h1>
        <p className="mt-3 max-w-xl font-display text-xl italic leading-snug text-[var(--color-text-secondary)]">
          {phrase.sub}
        </p>
        {displayName ? (
          <p className="mt-3 text-sm text-[var(--color-text-tertiary)]">
            Edition prepared for <span className="text-[var(--color-text-secondary)]">{displayName}</span>.
          </p>
        ) : null}
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-l border-[var(--color-border-subtle)] pl-6">
        <div>
          <dt className="text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Events · 24h</dt>
          <dd className="mt-1 font-mono-numbers text-3xl text-[var(--color-text-primary)]">
            {events24h ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">Insights · 24h</dt>
          <dd className="mt-1 font-mono-numbers text-3xl text-[var(--color-text-primary)]">
            {insights24h ?? "—"}
          </dd>
        </div>
        <div className="col-span-2 pt-2 text-[11px] leading-relaxed text-[var(--color-text-tertiary)]">
          A daily briefing, not advice. We surface market-moving events and label every directional call with a
          confidence number calibrated against our historical hit-rate. Hits and misses are public.
        </div>
      </dl>
    </section>
  );
}
