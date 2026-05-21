import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@marketpulse/ai", async () => {
  const actual = await vi.importActual<typeof import("@marketpulse/ai")>("@marketpulse/ai");
  return {
    ...actual,
    getGroqClient: vi.fn(),
  };
});

import { getGroqClient, MODELS } from "@marketpulse/ai";
import { classifyEvent } from "../classifier";

const makeMock = (content: string) => ({
  chat: { completions: { create: vi.fn().mockResolvedValue({ choices: [{ message: { content } }] }) } },
});

beforeEach(() => vi.clearAllMocks());

describe("classifyEvent", () => {
  it("parses well-formed JSON", async () => {
    (getGroqClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(makeMock(JSON.stringify({
      is_market_moving: true, urgency: "breaking", category: "geopolitical",
      implied_assets: ["BRENT", "ONGC"], implied_asset_class: "commodity", confidence: 0.9,
    })));
    const r = await classifyEvent({ title: "t", summary: null, categories: [], regions: [] });
    expect(r.output.urgency).toBe("breaking");
    expect(r.output.implied_assets).toEqual(["BRENT", "ONGC"]);
    expect(r.modelUsed).toBe(MODELS.groqPrimary);
  });

  it("strips code fences", async () => {
    (getGroqClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(makeMock(
      "```json\n" + JSON.stringify({
        is_market_moving: false, urgency: "normal", category: "noise",
        implied_assets: [], implied_asset_class: null, confidence: 0.95,
      }) + "\n```"
    ));
    const r = await classifyEvent({ title: "t", summary: null, categories: [], regions: [] });
    expect(r.output.is_market_moving).toBe(false);
  });

  it("retries on bad JSON then fails open", async () => {
    const create = vi.fn().mockResolvedValue({ choices: [{ message: { content: "not json" } }] });
    (getGroqClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ chat: { completions: { create } } });
    const r = await classifyEvent({ title: "t", summary: null, categories: [], regions: [] });
    expect(create).toHaveBeenCalledTimes(2);
    expect(r.output.is_market_moving).toBe(true);
    expect(r.output.urgency).toBe("normal");
    expect(r.modelUsed).toContain("fail-open");
  });
});
