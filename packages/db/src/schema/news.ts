import { pgTable, uuid, text, varchar, real, timestamp, jsonb, index } from "drizzle-orm/pg-core";

export const newsArticles = pgTable("news_articles", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  source: varchar("source", { length: 100 }).notNull(),
  url: text("url").notNull().unique(),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
  contentSnippet: text("content_snippet"),
  imageUrl: text("image_url"),
  urlHash: varchar("url_hash", { length: 64 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("news_published_idx").on(table.publishedAt),
  index("news_source_idx").on(table.source),
]);

export const newsAnalysis = pgTable("news_analysis", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id").notNull().references(() => newsArticles.id, { onDelete: "cascade" }).unique(),
  sentimentScore: real("sentiment_score").notNull(),
  sentimentLabel: varchar("sentiment_label", { length: 10 }).notNull(),
  confidence: real("confidence").notNull(),
  impactSummary: text("impact_summary"),
  affectedAssets: jsonb("affected_assets").notNull().default([]),
  historicalPatterns: text("historical_patterns"),
  timeframe: varchar("timeframe", { length: 20 }),
  severity: varchar("severity", { length: 10 }),
  analyzedByModel: varchar("analyzed_by_model", { length: 50 }).notNull(),
  cachedUntil: timestamp("cached_until", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("analysis_article_idx").on(table.articleId),
  index("analysis_sentiment_idx").on(table.sentimentLabel),
]);

export const newsArticleAssets = pgTable("news_article_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id").notNull().references(() => newsArticles.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 20 }).notNull(),
}, (table) => [
  index("naa_article_idx").on(table.articleId),
  index("naa_symbol_idx").on(table.symbol),
]);
