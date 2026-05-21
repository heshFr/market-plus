import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--color-border-subtle)] bg-[var(--color-canvas)] mt-16 px-4 py-8">
      <div className="mx-auto max-w-3xl text-[11px] leading-relaxed text-[var(--color-text-tertiary)]">
        <p>
          MarketPulse provides educational information and AI-generated analysis of publicly available data.
          We are not a registered investment advisor or research analyst. Nothing on this platform constitutes a
          recommendation to buy, sell, or hold any security or asset. Past events do not predict future results.
          You may lose money. Consult a qualified professional before making financial decisions.
        </p>
        <nav className="mt-3 flex flex-wrap gap-x-4 gap-y-1 uppercase tracking-wider">
          <Link href="/methodology" className="hover:text-[var(--color-text-secondary)]">Methodology</Link>
          <Link href="/terms" className="hover:text-[var(--color-text-secondary)]">Terms</Link>
          <Link href="/privacy" className="hover:text-[var(--color-text-secondary)]">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}
