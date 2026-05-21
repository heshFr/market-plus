import Anthropic from "@anthropic-ai/sdk";
import Groq from "groq-sdk";

let anthropic: Anthropic | null = null;
let groq: Groq | null = null;

export function getAnthropicClient(): Anthropic {
  if (!anthropic) {
    anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  }
  return anthropic;
}

export function getGroqClient(): Groq {
  if (!groq) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });
  }
  return groq;
}

// Model identifiers per spec §5.5 / §8.1
export const MODELS = {
  groqPrimary: "llama-3.3-70b-versatile",
  anthropicFallback: "claude-haiku-4-5-20251001",
  anthropicPremium: "claude-opus-4-7",
} as const;

export type ModelTier = "primary" | "premium";
