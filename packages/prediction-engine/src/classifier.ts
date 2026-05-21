import { getGroqClient, MODELS } from "@marketpulse/ai";
import type { ClassifierOutput, EventCategory, AssetClass, Urgency } from "./types";
import { CLASSIFIER_SYSTEM_PROMPT, buildClassifierUserMessage } from "./prompts/classifier";

const VALID_URGENCY = new Set<Urgency>(["breaking", "hot", "normal"]);
const VALID_CAT = new Set<EventCategory>([
  "geopolitical","earnings","macro","corp_action","regulatory","commodity","currency","noise",
]);
const VALID_CLASS = new Set<AssetClass>(["equity","index","fx","commodity"]);

export interface ClassifierInput {
  title: string;
  summary: string | null;
  categories: string[];
  regions: string[];
}

export interface ClassifierResult {
  output: ClassifierOutput;
  modelUsed: string;
  latencyMs: number;
}

function extractJson(raw: string): string {
  const fence = raw.match(/```(?:json)?\s*([\s\S]+?)\s*```/);
  if (fence?.[1]) return fence[1].trim();
  const a = raw.indexOf("{");
  const b = raw.lastIndexOf("}");
  return a >= 0 && b > a ? raw.slice(a, b + 1) : raw.trim();
}

function validate(parsed: unknown): ClassifierOutput {
  if (!parsed || typeof parsed !== "object") throw new Error("classifier: non-object");
  const p = parsed as Record<string, unknown>;
  const urgency = String(p.urgency ?? "").toLowerCase() as Urgency;
  const category = String(p.category ?? "").toLowerCase() as EventCategory;
  const assetClassRaw = p.implied_asset_class;
  const assetClass = assetClassRaw === null || assetClassRaw === "null" || assetClassRaw === ""
    ? null
    : (String(assetClassRaw).toLowerCase() as AssetClass);
  if (!VALID_URGENCY.has(urgency)) throw new Error(`classifier: bad urgency ${urgency}`);
  if (!VALID_CAT.has(category)) throw new Error(`classifier: bad category ${category}`);
  if (assetClass !== null && !VALID_CLASS.has(assetClass)) throw new Error(`classifier: bad asset_class ${assetClass}`);
  const assets = Array.isArray(p.implied_assets) ? (p.implied_assets as unknown[]).map(String) : [];
  const conf = Math.max(0, Math.min(1, Number(p.confidence ?? 0)));
  if (!isFinite(conf)) throw new Error("classifier: bad confidence");
  return {
    is_market_moving: Boolean(p.is_market_moving),
    urgency,
    category,
    implied_assets: assets,
    implied_asset_class: assetClass,
    confidence: conf,
  };
}

export async function classifyEvent(input: ClassifierInput): Promise<ClassifierResult> {
  const groq = getGroqClient();
  const start = Date.now();
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const completion = await groq.chat.completions.create({
        model: MODELS.groqPrimary,
        messages: [
          { role: "system", content: CLASSIFIER_SYSTEM_PROMPT },
          { role: "user", content: buildClassifierUserMessage(input) },
        ],
        temperature: attempt === 1 ? 0.2 : 0,
        max_tokens: 400,
        response_format: { type: "json_object" },
      });
      const text = completion.choices[0]?.message?.content ?? "";
      const output = validate(JSON.parse(extractJson(text)));
      return { output, modelUsed: MODELS.groqPrimary, latencyMs: Date.now() - start };
    } catch (e) {
      lastErr = e;
    }
  }
  return {
    output: {
      is_market_moving: true,
      urgency: "normal",
      category: "noise",
      implied_assets: [],
      implied_asset_class: null,
      confidence: 0.3,
    },
    modelUsed: `${MODELS.groqPrimary} (fail-open: ${lastErr instanceof Error ? lastErr.message : "unknown"})`,
    latencyMs: Date.now() - start,
  };
}
