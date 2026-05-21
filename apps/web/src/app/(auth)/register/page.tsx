"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase-browser";
import { BrandMark } from "@/components/shared/brand-mark";
import { GradientMeshBg } from "@/components/3d/gradient-mesh-bg";

const HeroOrbs = dynamic(() => import("@/components/3d/hero-orbs").then((m) => m.HeroOrbs), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" />,
});

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      setSuccess(true);
      setTimeout(() => router.push("/onboarding"), 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes("failed to fetch")) {
        setError("Can't reach auth server. Your Supabase project may be paused — resume it at supabase.com/dashboard.");
      } else {
        setError("Something went wrong. Please try again.");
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
      setError("OAuth sign-up failed. Please try again.");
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
              Free at launch · India trader companion
            </p>
            <h2 className="mt-4 font-display text-4xl leading-[1.05] tracking-[-0.02em] text-[var(--color-text-primary)]">
              <span className="text-gradient-up">One account.</span>
              <br />
              Every call we make. Every receipt.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--color-text-secondary)]">
              Watchlists, alerts, broker holdings, push notifications, calibrated confidence on every
              directional call. We never sell your data, never trade on your behalf.
            </p>
            <ul className="mt-6 space-y-2 text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
              <li className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-[var(--color-up)]" /> Free during India beta</li>
              <li className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-[var(--color-up)]" /> No credit card</li>
              <li className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-[var(--color-up)]" /> Delete anytime</li>
            </ul>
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
              Create account · Edition
            </p>
            <h1 className="mt-2 font-display text-3xl leading-tight text-[var(--color-text-primary)]">
              Welcome aboard
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Free during India beta. Cancel anytime.
            </p>

            {error ? (
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-[var(--color-down)]/30 bg-[var(--color-down)]/10 px-3 py-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-down)]" />
                <p className="text-xs leading-relaxed text-[var(--color-down)]">{error}</p>
              </div>
            ) : null}

            {success ? (
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-[var(--color-up)]/30 bg-[var(--color-up)]/10 px-3 py-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-up)]" />
                <p className="text-xs leading-relaxed text-[var(--color-up)]">Account created. Redirecting…</p>
              </div>
            ) : null}

            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                  Full name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Hetesh"
                  className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 px-3.5 py-2.5 font-mono text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none transition-colors focus:border-[var(--color-text-primary)]"
                />
              </div>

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
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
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

              <div className="space-y-1.5">
                <label className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">
                  Confirm password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="Repeat to confirm"
                  className="w-full rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 px-3.5 py-2.5 font-mono text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none transition-colors focus:border-[var(--color-text-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={loading || success}
                className="btn-magnetic flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[var(--color-canvas)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {loading ? "Creating…" : "Create account →"}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--color-border-subtle)]" />
              <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">or</span>
              <div className="h-px flex-1 bg-[var(--color-border-subtle)]" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleOAuth("google")}
                disabled={oauthLoading !== null}
                className="btn-magnetic flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {oauthLoading === "google" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Google"}
              </button>
              <button
                onClick={() => handleOAuth("github")}
                disabled={oauthLoading !== null}
                className="btn-magnetic flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {oauthLoading === "github" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "GitHub"}
              </button>
            </div>

            <p className="mt-6 text-center text-xs text-[var(--color-text-tertiary)]">
              Already have an account?{" "}
              <Link href="/login" className="text-[var(--color-text-primary)] underline-offset-4 hover:underline">
                Sign in →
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
              Look around first. No sign-up needed.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
