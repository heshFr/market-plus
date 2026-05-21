import Link from "next/link";
import { PublicShell } from "@/components/shared/public-shell";

export const metadata = { title: "Terms of Service · MarketPulse" };

export default function TermsPage() {
  return (
    <PublicShell active="terms">
    <article className="mx-auto max-w-3xl px-5 py-14 text-[var(--color-text-secondary)]">
      <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">Legal</p>
      <h1 className="mt-2 font-display text-5xl leading-[1.02] tracking-[-0.02em] text-[var(--color-text-primary)]">
        Terms of Service
      </h1>
      <p className="mt-2 text-xs uppercase tracking-wider text-[var(--color-text-tertiary)]">
        Last updated: April 27, 2026
      </p>

      <Section title="1. Educational service, not advice">
        MarketPulse provides educational information and AI-generated analysis of publicly available data. We are not
        a registered investment advisor, research analyst, or broker. Nothing on this platform constitutes a
        recommendation to buy, sell, or hold any security or asset.
      </Section>

      <Section title="2. No warranty">
        Data may be delayed, incomplete, or incorrect. AI-generated content may contain errors. Past events do not
        predict future results. You may lose money. We are not liable for any user trading outcome, loss of profit,
        or other damages arising from your use of MarketPulse.
      </Section>

      <Section title="3. Your responsibility">
        You are responsible for verifying information from primary sources before acting. Consult a qualified
        professional before making financial decisions.
      </Section>

      <Section title="4. Broker connections">
        Where supported, MarketPulse may connect to your broker account in read-only mode to display your holdings.
        We do not place trades on your behalf in v1. You may revoke broker access at any time in Settings, which
        deletes the encrypted credential record immediately.
      </Section>

      <Section title="5. Account termination">
        We may suspend or terminate accounts that abuse the service, violate applicable laws, or attempt to extract
        data at scale. You may delete your account at any time, which removes all your personal data within 30 days.
      </Section>

      <Section title="6. Governing law">
        These Terms are governed by the laws of India. Disputes will be resolved in the courts of Mumbai.
      </Section>
    </article>
    </PublicShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl text-[var(--color-text-primary)]">{title}</h2>
      <p className="mt-2 leading-relaxed">{children}</p>
    </section>
  );
}
