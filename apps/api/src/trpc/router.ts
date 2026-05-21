import { router } from "./init.js";
import { assetsRouter } from "./routers/assets.js";
import { watchlistsRouter } from "./routers/watchlists.js";
import { newsRouter } from "./routers/news.js";
import { alertsRouter } from "./routers/alerts.js";
import { portfolioRouter } from "./routers/portfolio.js";
import { dashboardRouter } from "./routers/dashboard.js";
import { insightsRouter } from "./routers/insights.js";
import { userRouter } from "./routers/user.js";
import { pricesRouter } from "./routers/prices.js";
import { notificationsRouter } from "./routers/notifications.js";
import { searchRouter } from "./routers/search.js";
import { eventsRouter } from "./routers/events.js";
import { brokersRouter } from "./routers/brokers.js";
import { predictionsRouter } from "./routers/predictions.js";
import { adminRouter } from "./routers/admin.js";
import { flagsRouter } from "./routers/flags.js";

export const appRouter = router({
  assets: assetsRouter,
  watchlists: watchlistsRouter,
  news: newsRouter,
  alerts: alertsRouter,
  portfolio: portfolioRouter,
  dashboard: dashboardRouter,
  insights: insightsRouter,
  user: userRouter,
  prices: pricesRouter,
  notifications: notificationsRouter,
  search: searchRouter,
  events: eventsRouter,
  brokers: brokersRouter,
  predictions: predictionsRouter,
  admin: adminRouter,
  flags: flagsRouter,
});

export type AppRouter = typeof appRouter;
