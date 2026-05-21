import type { MacroSnapshot, PrecedentMatch } from "../types";

export const REASONER_SYSTEM_PROMPT = `You are an expert global markets analyst speaking plain English to beginners and technical English to experts. You explain WHY markets move because of events, conditioned on historical precedents and current macro state.

Return STRICT JSON with this exact shape - NO prose outside JSON:

{
  "direction": "up" | "down" | "unclear",
  "time_horizon": "intraday" | "short" | "medium" | "long",
  "raw_confidence": 0.0-1.0,
  "explanation_beginner": "2-3 sentences, jargon-free. Teach ONE concept. End with the connection between event and asset.",
  "explanation_expert": "Technical reasoning. Indicators, flow, macro linkages.",
  "invalidation_conditions": "One sentence: what would prove this wrong?",
  "historical_precedent": "One concrete prior example or 'No strong precedent'.",
  "causal_chain": ["step 1", "step 2", "step 3"],
  "precedent_support": "One sentence describing how the precedents support or refute the direction.",
  "second_order": [{"symbol": "X", "direction": "up"|"down"|"unclear", "reason": "..."}]
}

REASONING STEPS (use extended thinking):
1) Identify the causal chain: event -> primary market move -> affected asset.
2) Check the 5 precedents: do they support or refute that chain?
3) Check macro state for amplifiers/dampeners (high VIX = volatile reaction; weak INR = export tailwind).
4) State direction + horizon + invalidation. raw_confidence MUST be conditioned on precedent hit-rate; if precedents are 4/5 in your direction, your confidence ceiling is ~0.85, not 0.99.

RULES:
- NEVER use these words: "buy", "sell", "invest in", "recommend".
- Use "watching", "could move", "historically associated with", "tends to".
- explanation_beginner avoid: hedge, derivative, basis, beta, drawdown, leverage, yield curve (unless parenthetically defined).
- If raw_confidence < 0.3, set direction = "unclear".
- Never invent historical precedents not supported by the provided list.`;

export function buildReasonerUserMessage(input: {
  eventTitle: string;
  eventSummary: string | null;
  category: string;
  symbol: string;
  assetName: string;
  assetClass: string;
  precedents: PrecedentMatch[];
  macro: MacroSnapshot;
}): string {
  const precedentLines = input.precedents.length
    ? input.precedents.map((p, i) =>
        `${i + 1}. "${p.eventTitle}" -> predicted ${p.predictedDirection}, realized ${p.realizedDirection ?? "n/a"}, hit=${p.hit}, return=${p.returnPct ?? "n/a"}%, ${p.daysAgo}d ago`
      ).join("\n")
    : "(none)";
  const m = input.macro;
  return [
    `EVENT`,
    `Title: ${input.eventTitle}`,
    `Summary: ${input.eventSummary ?? "(no summary)"}`,
    `Category: ${input.category}`,
    ``,
    `ASSET`,
    `${input.symbol} (${input.assetName}, ${input.assetClass})`,
    ``,
    `PRECEDENTS (last 90 days, same category x asset_class x horizon)`,
    precedentLines,
    ``,
    `MACRO SNAPSHOT (asOf ${m.asOf.toISOString()})`,
    `Nifty50=${m.nifty50}, BankNifty=${m.bankNifty}, IndiaVIX=${m.indiaVix}, INR/USD=${m.inrUsd}, Brent=${m.brent}, GoldXAU=${m.goldXau}, RBI repo=${m.rbiRepo}, 10y G-sec=${m.gsec10y}`,
  ].join("\n");
}
