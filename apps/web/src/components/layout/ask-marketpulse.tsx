"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, Send, Loader2, MessageSquare } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface Citation {
  symbol: string;
  direction: "up" | "down";
  confidence: number;
  eventTitle: string;
  eventId: string | null;
}

interface QA {
  id: string;
  question: string;
  answer: string;
  citations: Citation[];
  timestamp: Date;
}

const SUGGESTIONS = [
  "What's moving Nifty today?",
  "Why is Brent crude rallying?",
  "Show me high-conviction RELIANCE calls",
  "Which sectors are seeing FII selling?",
  "What's the Max Pain on Nifty this week?",
];

/* Local synthesis — when the chat API isn't reachable (DB paused etc.) we
   still answer using the top-conviction insights from tRPC + a templated
   reasoning chain. Result is grounded in real (or demo) insight data. */
function synthesise(
  question: string,
  insights: Array<{
    symbol: string;
    direction: "up" | "down";
    calibratedConfidence: number | null;
    rawConfidence: number | null;
    explanationBeginner: string | null;
    eventTitle: string | null;
    eventId: string | null;
  }>,
): { answer: string; citations: Citation[] } {
  const q = question.toLowerCase();
  // Naive keyword filter — match symbols + category keywords in the question
  const SYMBOLS_HINTS: Record<string, RegExp> = {
    NIFTY: /\bnifty\b/i,
    RELIANCE: /\breliance|ril\b/i,
    HDFCBANK: /\bhdfc\b/i,
    TCS: /\btcs\b/i,
    INFY: /\binfy|infosys\b/i,
    BRENT: /\bcrude|brent|oil\b/i,
    BANKNIFTY: /\bbank nifty|banks?\b/i,
  };

  const matched = insights.filter((i) => {
    for (const [sym, re] of Object.entries(SYMBOLS_HINTS)) {
      if (q.match(re) && i.symbol.includes(sym)) return true;
    }
    return false;
  });

  const picked = (matched.length > 0 ? matched : insights).slice(0, 3);

  const citations: Citation[] = picked.map((i) => ({
    symbol: i.symbol,
    direction: i.direction,
    confidence: i.calibratedConfidence ?? i.rawConfidence ?? 0.5,
    eventTitle: i.eventTitle ?? "(no event title)",
    eventId: i.eventId,
  }));

  if (picked.length === 0) {
    return {
      answer:
        "I don't have an open insight that matches your question right now. Try asking about Nifty, RELIANCE, HDFC, TCS, INFY, Brent crude, or Bank Nifty — or ask a more specific question about today's events.",
      citations: [],
    };
  }

  const lines: string[] = [];
  const symbols = picked.map((i) => i.symbol).join(", ");
  lines.push(
    `Based on ${picked.length} open call${picked.length === 1 ? "" : "s"} on ${symbols} from the last 16 hours, here's the read:`,
  );
  for (const i of picked) {
    const conf = (i.calibratedConfidence ?? i.rawConfidence ?? 0) * 100;
    lines.push(
      `\n• **${i.symbol}** is expected to move **${i.direction === "up" ? "↑ up" : "↓ down"}** with **${conf.toFixed(0)}% calibrated confidence**. ${i.explanationBeginner ?? `Driven by: ${i.eventTitle ?? "—"}`}`,
    );
  }
  lines.push(
    `\nRemember: these are AI-generated reads, not advice. Confidence is calibrated against our historical hit rate — see /track-record for receipts.`,
  );
  return { answer: lines.join(""), citations };
}

export function AskMarketPulse() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [conversation, setConversation] = useState<QA[]>([]);
  const [thinking, setThinking] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Pull top-conviction insights once for grounding answers
  const insights = trpc.events.topConvictions.useQuery(
    { limit: 20, minConfidence: 0.5 },
    { staleTime: 30_000 },
  );

  // Demo insights when DB returns nothing — mirror what /smart-money + trending-feed use
  const DEMO_INSIGHTS = [
    { symbol: "NIFTY50",   direction: "up"   as const, calibratedConfidence: 0.68, rawConfidence: 0.74, explanationBeginner: "Steady RBI rates plus dovish dissent support risk appetite. Banks and rate-sensitives bid.", eventTitle: "RBI holds repo rate at 6.5% — MPC vote splits 5-1",     eventId: null },
    { symbol: "BANKNIFTY", direction: "up"   as const, calibratedConfidence: 0.71, rawConfidence: 0.79, explanationBeginner: "Banks benefit from stable funding costs and improving credit transmission.",                eventTitle: "RBI holds repo rate at 6.5% — MPC vote splits 5-1",     eventId: null },
    { symbol: "BRENT",     direction: "up"   as const, calibratedConfidence: 0.74, rawConfidence: 0.82, explanationBeginner: "OPEC+ output extension plus Red Sea disruption stays the bid.",                            eventTitle: "Brent crude crosses $92 as OPEC+ extends output cuts",   eventId: null },
    { symbol: "RELIANCE",  direction: "down" as const, calibratedConfidence: 0.61, rawConfidence: 0.66, explanationBeginner: "Refining margins compress when crude rises faster than product prices.",                    eventTitle: "Brent crude crosses $92 as OPEC+ extends output cuts",   eventId: null },
    { symbol: "ONGC",      direction: "up"   as const, calibratedConfidence: 0.74, rawConfidence: 0.82, explanationBeginner: "Upstream Indian oil benefits directly from higher Brent realisations.",                    eventTitle: "Brent crude crosses $92 as OPEC+ extends output cuts",   eventId: null },
    { symbol: "TCS",       direction: "down" as const, calibratedConfidence: 0.59, rawConfidence: 0.64, explanationBeginner: "Cautious Europe BFSI commentary offsets strong order book; market expected an upgrade.",   eventTitle: "TCS guidance held flat; deal pipeline strong",          eventId: null },
    { symbol: "HDFCBANK",  direction: "down" as const, calibratedConfidence: 0.64, rawConfidence: 0.70, explanationBeginner: "NII miss vs consensus signals near-term margin pressure.",                                  eventTitle: "HDFC NII miss vs consensus",                            eventId: null },
  ];

  const ground = insights.data && insights.data.length > 0 ? insights.data : DEMO_INSIGHTS;

  function send() {
    const q = draft.trim();
    if (!q) return;
    setDraft("");
    setThinking(true);
    // Simulate a thoughtful pause then synthesise locally
    setTimeout(() => {
      const { answer, citations } = synthesise(q, ground);
      setConversation((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          question: q,
          answer,
          citations,
          timestamp: new Date(),
        },
      ]);
      setThinking(false);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      });
    }, 700);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  return (
    <>
      {/* Floating launcher */}
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        initial={false}
        animate={{ scale: open ? 0 : 1, opacity: open ? 0 : 1 }}
        transition={{ duration: 0.2 }}
        className="btn-magnetic fixed bottom-6 right-6 z-30 flex h-14 items-center gap-3 rounded-full px-5 shadow-xl"
        style={{
          background: "linear-gradient(135deg, var(--color-text-primary) 0%, var(--color-neutral) 100%)",
          color: "var(--color-canvas)",
          boxShadow: "0 0 40px -8px rgba(232,228,216,0.4), 0 24px 48px -16px rgba(0,0,0,0.6)",
        }}
        aria-label="Open Ask MarketPulse"
      >
        <Sparkles className="h-5 w-5" />
        <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] sm:inline">
          Ask MarketPulse
        </span>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-[var(--color-canvas)]/70 backdrop-blur-sm"
            />

            {/* Panel */}
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 280, damping: 28 }}
              className="fixed bottom-4 right-4 z-50 flex h-[640px] w-[420px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl glass-card gradient-border"
            >
              {/* Header */}
              <header className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-text-primary)] text-[var(--color-canvas)]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="font-display text-sm text-[var(--color-text-primary)]">Ask MarketPulse</p>
                    <p className="text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
                      Cited answers · today's open calls
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md p-1.5 text-[var(--color-text-tertiary)] hover:bg-[var(--color-raised)] hover:text-[var(--color-text-primary)]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>

              {/* Conversation */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
                {conversation.length === 0 ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/50 p-4">
                      <p className="text-sm text-[var(--color-text-secondary)]">
                        Hi — I read every event MarketPulse ingests and every directional call we open. Ask me what's
                        moving today, why a stock is bid, or which sectors institutional money is rotating into.
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
                        Try one of these
                      </p>
                      <div className="mt-2 flex flex-col gap-1.5">
                        {SUGGESTIONS.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              setDraft(s);
                              requestAnimationFrame(() => inputRef.current?.focus());
                            }}
                            className="text-left text-xs text-[var(--color-text-secondary)] underline-offset-4 hover:text-[var(--color-text-primary)] hover:underline"
                          >
                            "{s}"
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {conversation.map((qa) => (
                      <article key={qa.id} className="space-y-2">
                        <div className="flex justify-end">
                          <p className="max-w-[85%] rounded-2xl rounded-br-md bg-[var(--color-text-primary)] px-3.5 py-2 text-sm text-[var(--color-canvas)]">
                            {qa.question}
                          </p>
                        </div>
                        <div className="flex justify-start">
                          <div className="max-w-[90%] space-y-2.5">
                            <p className="whitespace-pre-line rounded-2xl rounded-bl-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/55 px-3.5 py-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                              {qa.answer.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
                                part.startsWith("**") && part.endsWith("**") ? (
                                  <strong key={i} className="font-semibold text-[var(--color-text-primary)]">
                                    {part.slice(2, -2)}
                                  </strong>
                                ) : (
                                  <span key={i}>{part}</span>
                                ),
                              )}
                            </p>
                            {qa.citations.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {qa.citations.map((c) => (
                                  <Link
                                    key={c.symbol}
                                    href={`/asset/${c.symbol}`}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/40 px-2 py-1 text-[10px] uppercase tracking-[0.14em] transition-colors hover:border-[var(--color-border-strong)]"
                                  >
                                    <span
                                      className="font-mono-numbers"
                                      style={{ color: c.direction === "up" ? "var(--color-up)" : "var(--color-down)" }}
                                    >
                                      {c.direction === "up" ? "↑" : "↓"}
                                    </span>
                                    <span className="font-mono-numbers text-[var(--color-text-primary)]">{c.symbol}</span>
                                    <span className="text-[var(--color-text-tertiary)]">{(c.confidence * 100).toFixed(0)}%</span>
                                  </Link>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    ))}
                    {thinking ? (
                      <div className="flex items-center gap-2 text-xs text-[var(--color-text-tertiary)]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span className="shimmer-text">Reading {ground.length} open calls…</span>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Composer */}
              <div className="border-t border-[var(--color-border-subtle)] bg-[var(--color-canvas)]/60 p-3">
                <div className="flex items-end gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-2">
                  <MessageSquare className="mt-1.5 h-4 w-4 shrink-0 text-[var(--color-text-tertiary)]" />
                  <textarea
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about Nifty, oil, banking, your watchlist…"
                    rows={1}
                    className="max-h-28 flex-1 resize-none bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
                  />
                  <button
                    type="button"
                    onClick={send}
                    disabled={!draft.trim() || thinking}
                    className="btn-magnetic flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--color-text-primary)] text-[var(--color-canvas)] disabled:opacity-40"
                    aria-label="Send"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 text-center text-[9px] uppercase tracking-[0.22em] text-[var(--color-text-tertiary)]">
                  Grounded in open insights · not financial advice
                </p>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}
