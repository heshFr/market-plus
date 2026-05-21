import { db, schema } from "@marketpulse/db";
import { process as runPredictionEngine } from "@marketpulse/prediction-engine";

type GdeltArticle = {
  url: string;
  url_mobile?: string;
  title: string;
  seendate: string; // YYYYMMDDTHHMMSSZ
  socialimage?: string;
  domain: string;
  language: string;
  sourcecountry: string;
};

type GdeltResponse = {
  articles?: GdeltArticle[];
};

const GDELT_BASE = process.env.GDELT_BASE_URL ?? "https://api.gdeltproject.org/api/v2";

// Themed queries → category tags. Each query becomes a separate fetch so we get
// balanced coverage across macro / earnings / geopolitics / regulatory.
const QUERY_PROFILES: Array<{ query: string; categories: string[]; severity: "low" | "medium" | "high" | "critical" }> = [
  { query: '("Federal Reserve" OR "interest rate" OR "rate cut" OR "rate hike" OR inflation OR CPI)', categories: ["macro", "monetary"], severity: "high" },
  { query: '(earnings OR "quarterly results" OR guidance) sourcelang:eng', categories: ["earnings"], severity: "medium" },
  { query: '(SEBI OR "Reserve Bank of India" OR RBI OR "India market")', categories: ["regulatory", "india"], severity: "high" },
  { query: '("oil price" OR OPEC OR "crude oil")', categories: ["energy", "macro"], severity: "medium" },
  { query: '(crypto OR Bitcoin OR Ethereum OR SEC OR ETF)', categories: ["crypto", "regulatory"], severity: "medium" },
  { query: '(war OR sanctions OR election OR geopolitics)', categories: ["geopolitical"], severity: "high" },
  { query: '(NVIDIA OR "chip ban" OR "AI chip" OR semiconductor)', categories: ["tech"], severity: "medium" },
];

function parseSeenDate(seendate: string): Date {
  // 20260427T143000Z -> 2026-04-27T14:30:00Z
  const iso = seendate.replace(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
    "$1-$2-$3T$4:$5:$6Z",
  );
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

async function fetchProfile(profile: typeof QUERY_PROFILES[number]): Promise<GdeltArticle[]> {
  const params = new URLSearchParams({
    query: profile.query,
    mode: "ArtList",
    format: "json",
    maxrecords: "50",
    sort: "DateDesc",
    timespan: "1h",
  });
  const url = `${GDELT_BASE}/doc/doc?${params.toString()}`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const ac = new AbortController();
    const tid = setTimeout(() => ac.abort(), 30_000);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "MarketPulse/1.0 (events ingestion)" },
        signal: ac.signal,
      });
      clearTimeout(tid);
      if (!res.ok) {
        console.warn(`GDELT ${res.status} for "${profile.query.slice(0, 40)}..."`);
        return [];
      }
      const text = await res.text();
      try {
        const data = JSON.parse(text) as GdeltResponse;
        return data.articles ?? [];
      } catch {
        return [];
      }
    } catch (err) {
      clearTimeout(tid);
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`GDELT attempt ${attempt}/3 failed: ${msg}`);
      if (attempt === 3) return [];
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  return [];
}

export type IngestSummary = {
  fetched: number;
  inserted: number;
  skipped: number;
};

export async function ingestGdeltEvents(): Promise<IngestSummary> {
  let fetched = 0;
  let inserted = 0;
  let skipped = 0;
  const freshIds: string[] = [];

  for (const profile of QUERY_PROFILES) {
    const articles = await fetchProfile(profile);
    fetched += articles.length;
    for (const a of articles) {
      const sourceId = a.url;
      const occurredAt = parseSeenDate(a.seendate);
      const result = await db
        .insert(schema.events)
        .values({
          source: "gdelt",
          sourceId,
          title: a.title,
          summary: null,
          url: a.url,
          regions: [a.sourcecountry?.toLowerCase() || "global"],
          categories: profile.categories,
          severity: profile.severity,
          rawPayload: a as unknown as Record<string, unknown>,
          occurredAt,
        })
        .onConflictDoNothing({ target: [schema.events.source, schema.events.sourceId] })
        .returning({ id: schema.events.id });
      if (result.length > 0) {
        inserted++;
        if (result[0]?.id) freshIds.push(result[0].id);
      } else {
        skipped++;
      }
    }
  }

  if (freshIds.length > 0) {
    const settled = await Promise.allSettled(freshIds.map((id) => runPredictionEngine(id)));
    let pe_ok = 0, pe_fail = 0;
    for (const r of settled) {
      if (r.status === "fulfilled") pe_ok++;
      else { pe_fail++; console.error("[ingest-gdelt] prediction failed:", r.reason instanceof Error ? r.reason.message : r.reason); }
    }
    console.log(`[ingest-gdelt] prediction engine: ${pe_ok} ok, ${pe_fail} failed`);
  }

  return { fetched, inserted, skipped };
}

// Allow running standalone: `node --import=tsx apps/api/src/jobs/ingest-gdelt.ts`
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  ingestGdeltEvents().then((s) => {
    console.log("GDELT ingest:", s);
    process.exit(0);
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
