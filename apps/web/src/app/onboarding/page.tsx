"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Check, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { InterestStep } from "@/components/onboarding/interest-step";
import { WatchlistStep } from "@/components/onboarding/watchlist-step";
import { LayoutStep } from "@/components/onboarding/layout-step";
import { NotificationStep, type NotificationPrefs } from "@/components/onboarding/notification-step";
import type { AssetType, LayoutTemplate } from "@marketpulse/shared";

const STEPS = ["Interests", "Watchlist", "Layout", "Notifications"] as const;

interface OnboardingState {
  interests: AssetType[];
  watchlist: string[];
  layout: LayoutTemplate | null;
  notifications: NotificationPrefs;
}

const DEFAULT_STATE: OnboardingState = {
  interests: [],
  watchlist: [],
  layout: null,
  notifications: {
    in_app: true,
    email: false,
    push: false,
    telegram: false,
  },
};

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 48 : -48,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -48 : 48,
    opacity: 0,
  }),
};

const transition = { duration: 0.22, ease: [0.4, 0, 0.2, 1] as const };

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [state, setState] = useState<OnboardingState>(DEFAULT_STATE);
  const [finishing, setFinishing] = useState(false);

  const totalSteps = STEPS.length;

  function next() {
    if (step < totalSteps - 1) {
      setDirection(1);
      setStep((s) => s + 1);
    }
  }

  function back() {
    if (step > 0) {
      setDirection(-1);
      setStep((s) => s - 1);
    }
  }

  async function finish() {
    setFinishing(true);
    await new Promise((r) => setTimeout(r, 400));
    router.push("/dashboard");
  }

  const canNext = step === 0 ? state.interests.length > 0 : true;
  const isLast = step === totalSteps - 1;

  return (
    <div className="flex min-h-screen flex-col bg-background px-4 py-8">
      <div className="mx-auto w-full max-w-2xl flex-1 flex flex-col">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-muted">
              <TrendingUp className="h-4 w-4 text-accent" />
            </div>
            <span className="font-semibold tracking-tight text-foreground">MarketPulse</span>
          </div>
          <Link
            href="/dashboard"
            className="text-sm text-muted transition-colors hover:text-foreground"
          >
            Skip setup
          </Link>
        </div>

        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-muted">
              Step {step + 1} of {totalSteps}
            </span>
            <span className="text-sm font-medium text-foreground">{STEPS[step]}</span>
          </div>
          <div className="flex gap-1.5">
            {STEPS.map((label, i) => (
              <div
                key={label}
                className={cn(
                  "h-1 flex-1 rounded-full transition-all duration-300",
                  i < step
                    ? "bg-accent"
                    : i === step
                      ? "bg-accent opacity-60"
                      : "bg-border",
                )}
              />
            ))}
          </div>
          <div className="mt-3 flex justify-between">
            {STEPS.map((label, i) => (
              <span
                key={label}
                className={cn(
                  "text-xs transition-colors",
                  i === step ? "font-medium text-accent" : "text-muted",
                )}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={transition}
              className="w-full"
            >
              {step === 0 && (
                <InterestStep
                  selected={state.interests}
                  onChange={(interests) => setState((s) => ({ ...s, interests }))}
                />
              )}
              {step === 1 && (
                <WatchlistStep
                  interests={state.interests}
                  selected={state.watchlist}
                  onChange={(watchlist) => setState((s) => ({ ...s, watchlist }))}
                />
              )}
              {step === 2 && (
                <LayoutStep
                  selected={state.layout}
                  onChange={(layout) => setState((s) => ({ ...s, layout }))}
                />
              )}
              {step === 3 && (
                <NotificationStep
                  selected={state.notifications}
                  onChange={(notifications) => setState((s) => ({ ...s, notifications }))}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-border pt-6">
          <button
            type="button"
            onClick={back}
            disabled={step === 0}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all",
              step === 0
                ? "pointer-events-none text-muted opacity-40"
                : "text-foreground hover:bg-card",
            )}
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={finish}
              disabled={finishing}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2 text-sm font-semibold text-white transition-all hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                finishing && "opacity-70",
              )}
            >
              {finishing ? (
                <>
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                    className="inline-block h-4 w-4 rounded-full border-2 border-white border-t-transparent"
                  />
                  Setting up...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Go to Dashboard
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={next}
              disabled={!canNext}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2 text-sm font-semibold text-white transition-all hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                !canNext && "cursor-not-allowed opacity-50",
              )}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
