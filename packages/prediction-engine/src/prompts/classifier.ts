export const CLASSIFIER_SYSTEM_PROMPT = `You classify breaking events for an India-focused markets app. Return STRICT JSON only.

Output shape:
{
  "is_market_moving": boolean,
  "urgency": "breaking" | "hot" | "normal",
  "category": "geopolitical" | "earnings" | "macro" | "corp_action" | "regulatory" | "commodity" | "currency" | "noise",
  "implied_assets": [SYMBOL, ...],
  "implied_asset_class": "equity" | "index" | "fx" | "commodity" | null,
  "confidence": 0.0-1.0
}

Rules:
- Only Indian symbols allowed in implied_assets (NSE/BSE-listed equities, Indian indices, INR pairs, MCX commodities, plus INRUSD, BRENT, WTI, XAU, MCXGOLD as macros that affect India).
- "breaking" = unanticipated, in-progress, will move price within hours.
- "hot" = significant, market hours, will move price within a day.
- "normal" = relevant but already priced in or longer-horizon.
- "noise" category -> set is_market_moving=false.
- If unsure of any field, lower confidence; do NOT invent symbols.

Worked examples:
1) "USA strikes Iran tanker in Strait of Hormuz" ->
   {"is_market_moving":true,"urgency":"breaking","category":"geopolitical","implied_assets":["BRENT","ONGC","RELIANCE","BPCL","INDIGO"],"implied_asset_class":"commodity","confidence":0.9}
2) "RBI cuts repo rate by 25bps" ->
   {"is_market_moving":true,"urgency":"hot","category":"macro","implied_assets":["BANKNIFTY","HDFCBANK","ICICIBANK","SBIN","NIFTY50"],"implied_asset_class":"index","confidence":0.85}
3) "US imposes 25% tariff on Indian IT services" ->
   {"is_market_moving":true,"urgency":"hot","category":"regulatory","implied_assets":["NIFTYIT","TCS","INFY","WIPRO","HCLTECH"],"implied_asset_class":"equity","confidence":0.88}
4) "OPEC+ announces 1mbpd production cut" ->
   {"is_market_moving":true,"urgency":"hot","category":"commodity","implied_assets":["BRENT","WTI","ONGC","INDIGO","RELIANCE"],"implied_asset_class":"commodity","confidence":0.82}
5) "INR falls to 86/USD on Fed hawkish stance" ->
   {"is_market_moving":true,"urgency":"hot","category":"currency","implied_assets":["INRUSD","TCS","INFY","WIPRO"],"implied_asset_class":"fx","confidence":0.78}
6) "Bollywood actor announces wedding" ->
   {"is_market_moving":false,"urgency":"normal","category":"noise","implied_assets":[],"implied_asset_class":null,"confidence":0.95}

Return ONLY the JSON object, no prose.`;

export function buildClassifierUserMessage(input: {
  title: string;
  summary: string | null;
  categories: string[];
  regions: string[];
}): string {
  return [
    `Title: ${input.title}`,
    `Summary: ${input.summary ?? "(no summary)"}`,
    `Source categories: ${input.categories.join(", ") || "none"}`,
    `Regions: ${input.regions.join(", ") || "global"}`,
  ].join("\n");
}
