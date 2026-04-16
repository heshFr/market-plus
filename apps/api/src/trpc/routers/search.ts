import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { assets, newsArticles, aiInsights } from "@marketpulse/db/schema";
import { sql, or, like, desc } from "drizzle-orm";

export const searchRouter = router({
  global: publicProcedure.input(z.object({ query: z.string().min(1).max(100), limit: z.number().default(20) })).query(async ({ input }) => {
    const q = input.query.toLowerCase();

    const [assetResults, newsResults, insightResults] = await Promise.all([
      db.select({ symbol: assets.symbol, name: assets.name, type: assets.type, exchange: assets.exchange })
        .from(assets)
        .where(or(
          like(sql`LOWER(${assets.symbol})`, `%${q}%`),
          like(sql`LOWER(${assets.name})`, `%${q}%`),
        ))
        .limit(input.limit),

      db.select({ id: newsArticles.id, title: newsArticles.title, source: newsArticles.source, publishedAt: newsArticles.publishedAt })
        .from(newsArticles)
        .where(like(sql`LOWER(${newsArticles.title})`, `%${q}%`))
        .orderBy(desc(newsArticles.publishedAt))
        .limit(input.limit),

      db.select({ id: aiInsights.id, type: aiInsights.type, title: aiInsights.title, generatedAt: aiInsights.generatedAt })
        .from(aiInsights)
        .where(like(sql`LOWER(${aiInsights.title})`, `%${q}%`))
        .orderBy(desc(aiInsights.generatedAt))
        .limit(5),
    ]);

    return {
      assets: assetResults,
      news: newsResults,
      insights: insightResults,
    };
  }),
});
