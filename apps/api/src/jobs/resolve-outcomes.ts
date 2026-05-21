import { resolveDue } from "@marketpulse/outcome-tracker";

export async function runResolveOutcomes(): Promise<{ ok: true; summary: Awaited<ReturnType<typeof resolveDue>> }> {
  const summary = await resolveDue({ batchSize: 200 });
  console.log(
    `[resolve-outcomes] attempted=${summary.attempted} resolved=${summary.resolved} failed=${summary.failed} bucketsRecomputed=${summary.bucketsRecomputed}`,
  );
  return { ok: true, summary };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  runResolveOutcomes().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
