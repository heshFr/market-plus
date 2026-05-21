"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import { BrandMark } from "@/components/shared/brand-mark";
import { GradientMeshBg } from "@/components/3d/gradient-mesh-bg";

const HeroOrbs = dynamic(() => import("@/components/3d/hero-orbs").then((m) => m.HeroOrbs), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" />,
});

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authError.message);
        return;
      }
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes("failed to fetch")) {
        setError("Can't reach auth server. Your Supabase project may be paused — resume it at supabase.com/dashboard.");
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github") {
    setError(null);
    setOauthLoading(provider);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (authError) {
        setError(authError.message);
        setOauthLoading(null);
      }
    } catch {
      setError("OAuth sign-in failed. Please try again.");
      setOauthLoading(null);
    }
  }

  return (
    <div className="relative isolate flex min-h-screen items-stretch overflow-hidden">
      <GradientMeshBg />

      <aside className="relative hidden flex-1 items-stretch overflow-hidden lg:flex">
        <div className="absolute inset-0">
          <HeroOrbs height={1080} />
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(120deg, rgba(11,11,14,0) 0%, rgba(11,11,14,0) 40%, rgba(11,11,14,0.85) 100%)",
          }}
        />
        <div className="relative z-10 flex h-full max-w-lg flex-col justify-between p-12">
          <Link href="/" className="flex items-center gap-3">
            <BrandMark size={32} />
            <span className="font-display text-lg text-[var(--color-text-primary)]">MarketPulse</span>
          </Link>
          <div>
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              The prediction-first companion · India launch
            </p>
            <h2 className="mt-4 font-display text-4xl leading-[1.05] tracking-[-0.02em] text-[var(--color-text-primary)]">
              Every call. <span className="text-gradient-up">Every receipt.</span>
              <br />
              Calibrated by our own history.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--color-text-secondary)]">
              Each glass orb is one of today's directional calls — size scales with calibrated confidence,
              colour with direction. We publish hits and misses both.
            </p>
            <div className="mt-6 flex items-center gap-4 text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)] pulse-live" />
                Live universe · NSE + indices + macro
              </span>
            </div>
          </div>
        </div>
      </aside>

      <main className="relative z-10 flex w-full items-center justify-center px-4 py-12 lg:w-[480px] lg:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandMark size={28} />
            <span className="font-display text-lg text-[var(--color-text-primary)]">MarketPulse</span>
          </div>

          <div className="glass-card gradient-border rounded-2xl p-8">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-text-tertiary)]">
              Sign in · Edition
            </p>
            <h1 className="mt-2 font-display text-3xl leading-tight text-[var(--color-text-primary)]">
              Welcome back
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Trust earned through receipts, not promises.
            </p>

            {error ? (
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-[var(--color-down)]/30 bg-[var(--color-down)]/10 px-3 py-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-down)]" />
                <p className="text-xs leading-relaxed text-[var(--color-down)]">{error}</p>
              </div>
            ) : null}

            <form onSubmit={handleSignIn} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 px-3.5 py-2.5 font-mono text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none transition-colors focus:border-[var(--color-text-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 px-3.5 py-2.5 pr-10 font-mono text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none transition-colors focus:border-[var(--color-text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-text-primary)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-magnetic flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[var(--color-canvas)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {loading ? "Signing in…" : "Sign in →"}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--color-border-subtle)]" />
              <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
                or
              </span>
              <div className="h-px flex-1 bg-[var(--color-border-subtle)]" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleOAuth("google")}
                disabled={oauthLoading !== null}
                className="btn-magnetic flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {oauthLoading === "google" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                )}
                Google
              </button>
              <button
                onClick={() => handleOAuth("github")}
                disabled={oauthLoading !== null}
                className="btn-magnetic flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {oauthLoading === "github" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <svg className="h-3.5 w-3.5 fill-[var(--color-text-primary)]" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                )}
                GitHub
              </button>
            </div>

            <p className="mt-6 text-center text-xs text-[var(--color-text-tertiary)]">
              No account?{" "}
              <Link href="/register" className="text-[var(--color-text-primary)] underline-offset-4 hover:underline">
                Create one →
              </Link>
            </p>
          </div>

          <div className="mt-6 space-y-2 text-center">
            <Link
              href="/dashboard"
              className="btn-magnetic flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--color-text-primary)] hover:bg-[var(--color-raised)]"
            >
              Continue as guest →
            </Link>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
              Full UI, demo content. No sign-in needed.{" "}
              <Link href="/track-record" className="text-[var(--color-text-secondary)] underline-offset-4 hover:underline">
                See track record →
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
