export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6">
      <h1 className="text-5xl font-bold tracking-tight">MarketPulse</h1>
      <p className="max-w-xl text-center text-muted">
        Real-time global markets intelligence — AI-powered news sentiment, smart alerts, portfolio
        tracking, and a premium dashboard.
      </p>
      <a
        href="/dashboard"
        className="rounded-lg bg-accent px-6 py-3 font-medium text-white transition hover:bg-accent-hover"
      >
        Open dashboard
      </a>
    </main>
  );
}
