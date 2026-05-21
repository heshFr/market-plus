import Link from "next/link";
import { PublicShell } from "@/components/shared/public-shell";

export const metadata = { title: "Privacy Policy · MarketPulse" };

export default function PrivacyPage() {
  return (
    <PublicShell active="privacy">
    <article className="mx-auto max-w-3xl px-5 py-14 text-[var(--color-text-secondary)]">
      <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">Legal</p>
      <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs uppercase tracking-wider text-[var(--color-text-tertiary)]">
        Last updated: April 27, 2026
      </p>

      <Section title="What we collect">
        Email address, display name (optional), country (optional), watchlist selections, and your reading mode preference.
        That's it. No KYC, no PAN, no bank account details.
      </Section>

      <Section title="What we don't share">
        We never sell your personal data. We never share your watchlist or holdings with advertisers or third parties.
      </Section>

      <Section title="Third parties we use">
        <ul className="mt-2 list-disc pl-6 space-y-1">
          <li>Supabase — authentication and database hosting</li>
          <li>Vercel — application hosting</li>
          <li>Upstash — Redis cache and message queue</li>
          <li>Anthropic, Groq — AI inference (event + asset only, never user identity)</li>
          <li>Finnhub, GNews, NewsAPI, Marketaux, GDELT, FRED — public market data</li>
        </ul>
      </Section>

      <Section title="Broker connections">
        If you connect a broker (Groww, Zerodha, Upstox, Angel One), we encrypt your API credentials at rest using
        AES-256. Tokens are never returned to the browser. You can disconnect at any time, which deletes the credential
        record immediately.
      </Section>

      <Section title="Your rights">
        You can view, export, or delete your data at any time from Settings. Email{" "}
        <a href="mailto:hello@marketpulse.app" className="underline">hello@marketpulse.app</a> for help.
      </Section>
    </article>
    </PublicShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl text-[var(--color-text-primary)]">{title}</h2>
      <div className="mt-2 leading-relaxed">{children}</div>
    </section>
  );
}
