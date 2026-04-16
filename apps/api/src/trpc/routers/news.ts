import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { newsArticles, newsAnalysis, newsArticleAssets } from "@marketpulse/db/schema";
import { eq, desc, and, inArray, type SQL } from "drizzle-orm";
import { newsFilterSchema } from "@marketpulse/shared";

export const newsRouter = router({
  feed: publicProcedure.input(newsFilterSchema).query(async ({ input }) => {
    const conditions: SQL[] = [];

    if (input.sentiment) conditions.push(eq(newsAnalysis.sentimentLabel, input.sentiment));
    if (input.severity) conditions.push(eq(newsAnalysis.severity, input.severity));
    if (input.source) conditions.push(eq(newsArticles.source, input.source));

    const baseQuery = db
      .select({ article: newsArticles, analysis: newsAnalysis })
      .from(newsArticles)
      .leftJoin(newsAnalysis, eq(newsArticles.id, newsAnalysis.articleId));

    const results = conditions.length > 0
      ? await baseQuery.where(and(...conditions)).orderBy(desc(newsArticles.publishedAt)).limit(input.limit)
      : await baseQuery.orderBy(desc(newsArticles.publishedAt)).limit(input.limit);

    return results.map((r) => ({ ...r.article, analysis: r.analysis }));
  }),

  getBySymbol: publicProcedure.input(z.object({ symbol: z.string(), limit: z.number().default(20) })).query(async ({ input }) => {
    const articleIds = await db
      .select({ articleId: newsArticleAssets.articleId })
      .from(newsArticleAssets)
      .where(eq(newsArticleAssets.symbol, input.symbol));

    if (articleIds.length === 0) return [];

    const ids = articleIds.map((a) => a.articleId);
    const results = await db
      .select({ article: newsArticles, analysis: newsAnalysis })
      .from(newsArticles)
      .leftJoin(newsAnalysis, eq(newsArticles.id, newsAnalysis.articleId))
      .where(inArray(newsArticles.id, ids))
      .orderBy(desc(newsArticles.publishedAt))
      .limit(input.limit);

    return results.map((r) => ({ ...r.article, analysis: r.analysis }));
  }),
});
