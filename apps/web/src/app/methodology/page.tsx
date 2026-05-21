import Link from "next/link";
import { PublicShell } from "@/components/shared/public-shell";

export const metadata = {
  title: "Methodology · MarketPulse",
  description: "How MarketPulse detects events, generates insights, and what we don't do.",
};

export default function MethodologyPage() {
  return (
    <PublicShell active="methodology">
    <article className="mx-auto max-w-3xl px-5 py-14 text-[var(--color-text-secondary)]">
      <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
        How we work
      </p>
      <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
        <span className="text-gradient-up">Methodology</span>
      </h1>
      <p className="mt-3 max-w-2xl text-base text-[var(--color-text-primary)]/85">
        Most market apps show you prices. MarketPulse shows you causes. Here's what's happening under the hood.
      </p>
      <div className="my-8 h-px w-full bg-gradient-to-r from-transparent via-[var(--color-border-strong)] to-transparent" />
      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-3">How MarketPulse works</h2>
      <p className="mt-4 leading-relaxed">
        Most market apps show you prices. MarketPulse shows you causes. Here's what's happening under the hood.
      </p>

      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-8">1. We detect events</h2>
      <p className="mt-3 leading-relaxed">
        We continuously pull from <strong>GDELT</strong> (a global news monitor),{" "}
        <strong>GNews</strong>, <strong>NewsAPI</strong>, <strong>Marketaux</strong>, and{" "}
        <strong>FRED</strong> (US macro data). New events land in our database every 10 minutes.
        We tag each event with regions and categories — macro, earnings, regulatory, geopolitical, energy, crypto, tech.
      </p>

      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-8">2. We generate insights</h2>
      <p className="mt-3 leading-relaxed">
        For each event, we ask a language model — primarily{" "}
        <strong>Claude (Anthropic)</strong>, with a Groq Llama fallback — to reason about which assets in our coverage
        universe might be affected. The model returns a direction (up/down/unclear), a confidence score, a beginner
        explanation, an expert explanation, what would invalidate the thesis, and a historical precedent if known.
      </p>
      <p className="mt-3 leading-relaxed">
        We cache every inference in Redis for 15 minutes. This keeps insights consistent for everyone reading the same
        event, and keeps cost low.
      </p>

      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-8">3. Learn vs. Expert</h2>
      <p className="mt-3 leading-relaxed">
        Both modes use the same insight record. <strong>Learn</strong> shows the plain-English explanation, a high/medium/low
        confidence label, and a glossary panel. <strong>Expert</strong> shows the technical reasoning, raw confidence
        score, invalidation conditions, and historical precedent.
      </p>

      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-8">4. What we are not</h2>
      <ul className="mt-3 space-y-1 list-disc pl-6 leading-relaxed">
        <li>We are not a trading bot.</li>
        <li>We are not a financial advisor.</li>
        <li>We are not a stock tip service.</li>
        <li>We are not guaranteeing returns.</li>
      </ul>
      <p className="mt-3 leading-relaxed">
        We never tell you to buy, sell, or invest in anything. We describe probability and reasoning. The decision is
        always yours.
      </p>

      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-8">5. Coverage scope</h2>
      <p className="mt-3 leading-relaxed">
        Launch coverage: top 30 cryptocurrencies, top 50 US large-cap stocks, 10 global indices, and key macro
        instruments (gold, oil WTI, USD index, US 10Y yield). You can add additional assets to your watchlist
        post-onboarding.
      </p>

      <h2 className="font-display text-2xl text-[var(--color-text-primary)] mt-8">Disclaimer</h2>
      <p className="mt-3 leading-relaxed">
        MarketPulse provides educational information and AI-generated analysis of publicly available data.
        We are not a registered investment advisor or research analyst. Nothing on this platform constitutes a
        recommendation to buy, sell, or hold any security or asset. Past events do not predict future results.
        You may lose money. Consult a qualified professional before making financial decisions.
      </p>
    </article>
    </PublicShell>
  );
}
