import type { events } from "@marketpulse/db/schema";

type EventRow = typeof events.$inferSelect;

export interface PreFilterResult {
  pass: boolean;
  reason: string | null;
}

const SEVERITY_FLOOR: Record<string, number> = { low: 0.2, medium: 0.5, high: 0.8, critical: 1.0 };

const ALWAYS_KEEP_CATEGORIES = new Set([
  "geopolitical", "regulatory", "macro", "monetary", "india", "energy",
]);

export function preFilter(event: EventRow): PreFilterResult {
  const sevScore = SEVERITY_FLOOR[event.severity ?? "medium"] ?? 0.5;
  const cats = new Set(event.categories ?? []);
  const hasKeepCat = [...cats].some((c) => ALWAYS_KEEP_CATEGORIES.has(c));
  if (sevScore < 0.3 && !hasKeepCat) {
    return { pass: false, reason: "low_severity" };
  }

  const language = (event.rawPayload as { language?: string } | null)?.language;
  if (language && language !== "English" && language !== "english" && language !== "en") {
    return { pass: false, reason: "non_english" };
  }

  return { pass: true, reason: "ok" };
}
