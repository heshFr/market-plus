import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@marketpulse/ai", async () => {
  const actual = await vi.importActual<typeof import("@marketpulse/ai")>("@marketpulse/ai");
  return { ...actual, getAnthropicClient: vi.fn() };
});

import { getAnthropicClient, MODELS } from "@marketpulse/ai";
import { reason } from "../reasoner";

const goodOutput = {
  direction: "up", time_horizon: "short", raw_confidence: 0.7,
  explanation_beginner: "When oil prices rise, oil producers like ONGC tend to earn more per barrel sold.",
  explanation_expert: "Brent +5% historically lifts ONGC realizations; flow data shows FII buying.",
  invalidation_conditions: "If OPEC reverses cut within 48h.",
  historical_precedent: "OPEC cut Mar 2025 saw ONGC +6% in 5 trading days.",
  causal_chain: ["OPEC cut", "Brent up", "ONGC up"],
  precedent_support: "4 of 5 similar geopolitical-crude events resulted in ONGC up.",
  second_order: [{ symbol: "INDIGO", direction: "down", reason: "fuel cost" }],
};

const mockClient = (text: string, usage = { input_tokens: 1000, output_tokens: 500 }) => ({
  messages: { create: vi.fn().mockResolvedValue({ content: [{ type: "text", text }], usage }) },
});

const baseInput = {
  eventTitle: "OPEC announces production cut",
  eventSummary: null,
  category: "commodity",
  symbol: "ONGC",
  assetName: "Oil and Natural Gas Corp",
  assetClass: "equity",
  precedents: [],
  macro: { nifty50:25000,bankNifty:55000,indiaVix:14,inrUsd:85,brent:82,goldXau:2500,rbiRepo:6.5,gsec10y:7.1,asOf:new Date() },
};

beforeEach(() => vi.clearAllMocks());

describe("reason", () => {
  it("returns parsed output on success", async () => {
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockClient(JSON.stringify(goodOutput)));
    const r = await reason(baseInput);
    expect(r.output.direction).toBe("up");
    expect(r.modelUsed).toBe(MODELS.anthropicPremium);
    expect(r.degraded).toBe(false);
    expect(r.costUsd).toBeGreaterThan(0);
  });

  it("flips low-confidence direction to unclear", async () => {
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(
      mockClient(JSON.stringify({ ...goodOutput, raw_confidence: 0.15 }))
    );
    const r = await reason(baseInput);
    expect(r.output.direction).toBe("unclear");
  });

  it("rejects forbidden word in beginner explanation", async () => {
    const create = vi.fn().mockResolvedValue({
      content: [{ type: "text", text: JSON.stringify({ ...goodOutput, explanation_beginner: "You should buy ONGC now." }) }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      messages: { create },
    });
    await expect(reason(baseInput)).rejects.toThrow(/failed primary.*forbidden word.*and fallback/);
  });

  it("falls back to Haiku on primary failure", async () => {
    const create = vi.fn()
      .mockRejectedValueOnce(new Error("opus down"))
      .mockResolvedValueOnce({ content: [{ type: "text", text: JSON.stringify(goodOutput) }], usage: { input_tokens: 100, output_tokens: 50 } });
    (getAnthropicClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ messages: { create } });
    const r = await reason(baseInput);
    expect(r.degraded).toBe(true);
    expect(r.modelUsed).toContain("fallback");
  });
});
