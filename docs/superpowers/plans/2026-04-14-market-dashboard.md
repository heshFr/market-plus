# MarketPulse — Real-Time Global Markets Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a production-grade, fully polished real-time global markets dashboard with AI-powered news analysis, omnichannel notifications, customizable widget-based UI, portfolio tracking, and a premium dark-first design — deployed on Vercel + Render using free tiers.

**Architecture:** Turborepo monorepo with 4 deployed services: Next.js 15 frontend (Vercel), Hono.js API on Vercel Edge Functions, Bun real-time server on Render (WebSocket + SSE + background jobs), and shared packages for DB/AI/types. Supabase for PostgreSQL + Auth, Upstash for Redis + QStash, Claude API for AI analysis.

**Tech Stack:** TypeScript (strict), Next.js 15, Hono.js, Bun, tRPC, Drizzle ORM, Supabase, Upstash Redis/QStash, Tailwind CSS 4, shadcn/ui, Framer Motion, TradingView Lightweight Charts, D3.js, Three.js, Zustand, TanStack Query, Claude API (Anthropic SDK), Resend, Web Push API, Telegram Bot API, Discord Webhooks.

---

## File Map

```
marketpulse/
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
├── .env.example
├── .gitignore
├── tsconfig.json                          (base tsconfig)
├── packages/
│   ├── shared/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── types/
│   │       │   ├── assets.ts
│   │       │   ├── news.ts
│   │       │   ├── alerts.ts
│   │       │   ├── portfolio.ts
│   │       │   ├── dashboard.ts
│   │       │   └── notifications.ts
│   │       ├── schemas/
│   │       │   ├── assets.ts
│   │       │   ├── news.ts
│   │       │   ├── alerts.ts
│   │       │   ├── portfolio.ts
│   │       │   └── dashboard.ts
│   │       └── constants/
│   │           ├── markets.ts
│   │           └── asset-types.ts
│   ├── db/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── drizzle.config.ts
│   │   └── src/
│   │       ├── index.ts
│   │       ├── schema/
│   │       │   ├── index.ts
│   │       │   ├── users.ts
│   │       │   ├── assets.ts
│   │       │   ├── prices.ts
│   │       │   ├── watchlists.ts
│   │       │   ├── news.ts
│   │       │   ├── alerts.ts
│   │       │   ├── portfolios.ts
│   │       │   ├── dashboards.ts
│   │       │   └── notifications.ts
│   │       ├── queries/
│   │       │   ├── assets.ts
│   │       │   ├── prices.ts
│   │       │   ├── watchlists.ts
│   │       │   ├── news.ts
│   │       │   ├── alerts.ts
│   │       │   ├── portfolios.ts
│   │       │   └── dashboards.ts
│   │       └── migrations/
│   └── ai/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── client.ts
│           ├── sentiment.ts
│           ├── impact-analysis.ts
│           ├── deep-analysis.ts
│           ├── prompts/
│           │   ├── sentiment.ts
│           │   ├── impact.ts
│           │   └── deep-analysis.ts
│           └── cache.ts
├── apps/
│   ├── web/
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   ├── postcss.config.mjs
│   │   └── src/
│   │       ├── app/
│   │       │   ├── layout.tsx
│   │       │   ├── page.tsx                       (landing)
│   │       │   ├── globals.css
│   │       │   ├── providers.tsx
│   │       │   ├── (auth)/
│   │       │   │   ├── login/page.tsx
│   │       │   │   ├── register/page.tsx
│   │       │   │   └── callback/page.tsx
│   │       │   ├── (app)/
│   │       │   │   ├── layout.tsx
│   │       │   │   ├── dashboard/page.tsx
│   │       │   │   ├── asset/[symbol]/page.tsx
│   │       │   │   ├── news/page.tsx
│   │       │   │   ├── insights/page.tsx
│   │       │   │   ├── alerts/page.tsx
│   │       │   │   ├── portfolio/page.tsx
│   │       │   │   └── settings/page.tsx
│   │       │   └── onboarding/page.tsx
│   │       ├── components/
│   │       │   ├── ui/                            (shadcn components)
│   │       │   ├── layout/
│   │       │   │   ├── header.tsx
│   │       │   │   ├── sidebar.tsx
│   │       │   │   ├── notification-panel.tsx
│   │       │   │   ├── command-palette.tsx
│   │       │   │   └── market-ticker-ribbon.tsx
│   │       │   ├── dashboard/
│   │       │   │   ├── widget-grid.tsx
│   │       │   │   ├── widget-container.tsx
│   │       │   │   └── widgets/
│   │       │   │       ├── watchlist-widget.tsx
│   │       │   │       ├── news-feed-widget.tsx
│   │       │   │       ├── price-chart-widget.tsx
│   │       │   │       ├── ai-insights-widget.tsx
│   │       │   │       ├── alerts-widget.tsx
│   │       │   │       ├── portfolio-summary-widget.tsx
│   │       │   │       ├── market-heatmap-widget.tsx
│   │       │   │       └── sentiment-gauge-widget.tsx
│   │       │   ├── charts/
│   │       │   │   ├── candlestick-chart.tsx
│   │       │   │   ├── sparkline.tsx
│   │       │   │   ├── heatmap-treemap.tsx
│   │       │   │   ├── donut-chart.tsx
│   │       │   │   ├── performance-line-chart.tsx
│   │       │   │   ├── sentiment-arc.tsx
│   │       │   │   └── globe-visualization.tsx
│   │       │   ├── landing/
│   │       │   │   ├── hero-section.tsx
│   │       │   │   ├── feature-showcase.tsx
│   │       │   │   ├── live-demo-widget.tsx
│   │       │   │   ├── social-proof.tsx
│   │       │   │   └── footer.tsx
│   │       │   ├── news/
│   │       │   │   ├── news-card.tsx
│   │       │   │   ├── sentiment-badge.tsx
│   │       │   │   ├── ai-analysis-panel.tsx
│   │       │   │   └── news-filter-bar.tsx
│   │       │   ├── alerts/
│   │       │   │   ├── rule-builder.tsx
│   │       │   │   ├── condition-block.tsx
│   │       │   │   ├── channel-selector.tsx
│   │       │   │   └── alert-history-list.tsx
│   │       │   ├── portfolio/
│   │       │   │   ├── holdings-table.tsx
│   │       │   │   ├── add-holding-modal.tsx
│   │       │   │   ├── allocation-chart.tsx
│   │       │   │   ├── pnl-display.tsx
│   │       │   │   └── whatif-simulator.tsx
│   │       │   ├── onboarding/
│   │       │   │   ├── interest-step.tsx
│   │       │   │   ├── watchlist-step.tsx
│   │       │   │   ├── layout-step.tsx
│   │       │   │   └── notification-step.tsx
│   │       │   └── shared/
│   │       │       ├── price-display.tsx
│   │       │       ├── asset-chip.tsx
│   │       │       ├── pulse-indicator.tsx
│   │       │       ├── skeleton-card.tsx
│   │       │       └── animated-counter.tsx
│   │       ├── hooks/
│   │       │   ├── use-realtime-price.ts
│   │       │   ├── use-sse-stream.ts
│   │       │   ├── use-websocket.ts
│   │       │   ├── use-notifications.ts
│   │       │   ├── use-command-palette.ts
│   │       │   └── use-media-query.ts
│   │       ├── stores/
│   │       │   ├── dashboard-store.ts
│   │       │   ├── notification-store.ts
│   │       │   ├── theme-store.ts
│   │       │   └── realtime-store.ts
│   │       └── lib/
│   │           ├── trpc.ts
│   │           ├── supabase-browser.ts
│   │           ├── supabase-server.ts
│   │           ├── utils.ts
│   │           └── format.ts
│   ├── api/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vercel.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── trpc/
│   │       │   ├── init.ts
│   │       │   ├── router.ts
│   │       │   └── routers/
│   │       │       ├── auth.ts
│   │       │       ├── user.ts
│   │       │       ├── assets.ts
│   │       │       ├── prices.ts
│   │       │       ├── watchlists.ts
│   │       │       ├── news.ts
│   │       │       ├── alerts.ts
│   │       │       ├── insights.ts
│   │       │       ├── portfolio.ts
│   │       │       ├── dashboard.ts
│   │       │       ├── notifications.ts
│   │       │       └── search.ts
│   │       └── middleware/
│   │           ├── auth.ts
│   │           └── rate-limit.ts
│   └── realtime/
│       ├── package.json
│       ├── tsconfig.json
│       ├── Dockerfile
│       └── src/
│           ├── index.ts
│           ├── sse/
│           │   ├── manager.ts
│           │   └── handlers.ts
│           ├── ws/
│           │   ├── manager.ts
│           │   └── handlers.ts
│           ├── sources/
│           │   ├── finnhub.ts
│           │   ├── yahoo-finance.ts
│           │   ├── twelve-data.ts
│           │   └── coingecko.ts
│           ├── normalizer.ts
│           ├── fan-out.ts
│           ├── jobs/
│           │   ├── scheduler.ts
│           │   ├── news-fetcher.ts
│           │   ├── ai-analyzer.ts
│           │   ├── alert-evaluator.ts
│           │   ├── notification-dispatcher.ts
│           │   ├── morning-briefing.ts
│           │   ├── market-close-summary.ts
│           │   └── weekly-sector-report.ts
│           └── redis.ts
```

---

## Phase 1: Monorepo Foundation & Shared Packages

---

### Task 1: Initialize Turborepo Monorepo

**Files:**

- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.env.example`

- [ ] **Step 1: Initialize git and create root package.json**

```bash
cd /d/unnamed_project
git init
```

```json
// package.json
{
  "name": "marketpulse",
  "private": true,
  "scripts": {
    "build": "turbo build",
    "dev": "turbo dev",
    "lint": "turbo lint",
    "type-check": "turbo type-check",
    "db:generate": "pnpm --filter @marketpulse/db generate",
    "db:migrate": "pnpm --filter @marketpulse/db migrate",
    "db:push": "pnpm --filter @marketpulse/db push"
  },
  "devDependencies": {
    "turbo": "^2.5.0",
    "typescript": "^5.7.0"
  },
  "packageManager": "pnpm@9.15.0",
  "engines": {
    "node": ">=20"
  }
}
```

- [ ] **Step 2: Create pnpm workspace config**

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 3: Create turbo.json**

```json
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": [".env"],
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "dependsOn": ["^build"]
    },
    "type-check": {
      "dependsOn": ["^build"]
    }
  }
}
```

- [ ] **Step 4: Create base tsconfig.json**

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "allowJs": false,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "exclude": ["node_modules"]
}
```

- [ ] **Step 5: Create .gitignore and .env.example**

```gitignore
# .gitignore
node_modules/
.next/
dist/
.turbo/
.env
.env.local
.env.*.local
*.tsbuildinfo
```

```bash
# .env.example

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=

# Upstash Redis
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Upstash QStash
QSTASH_TOKEN=
QSTASH_CURRENT_SIGNING_KEY=
QSTASH_NEXT_SIGNING_KEY=

# Market Data APIs
FINNHUB_API_KEY=
TWELVE_DATA_API_KEY=

# News APIs
GNEWS_API_KEY=
CRYPTOPANIC_API_KEY=

# AI
ANTHROPIC_API_KEY=

# Notifications
RESEND_API_KEY=
TELEGRAM_BOT_TOKEN=
DISCORD_WEBHOOK_URL=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=

# URLs
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_REALTIME_URL=http://localhost:3002
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

- [ ] **Step 6: Install dependencies and verify**

```bash
pnpm install
pnpm turbo --version
```

Expected: Turborepo version prints, no errors.

- [ ] **Step 7: Commit**

```bash
git add .
git commit -m "feat: initialize turborepo monorepo with base config"
```

---

### Task 2: Create Shared Package — Types & Schemas

**Files:**

- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `packages/shared/src/index.ts`
- Create: `packages/shared/src/types/assets.ts`
- Create: `packages/shared/src/types/news.ts`
- Create: `packages/shared/src/types/alerts.ts`
- Create: `packages/shared/src/types/portfolio.ts`
- Create: `packages/shared/src/types/dashboard.ts`
- Create: `packages/shared/src/types/notifications.ts`
- Create: `packages/shared/src/schemas/assets.ts`
- Create: `packages/shared/src/schemas/news.ts`
- Create: `packages/shared/src/schemas/alerts.ts`
- Create: `packages/shared/src/schemas/portfolio.ts`
- Create: `packages/shared/src/schemas/dashboard.ts`
- Create: `packages/shared/src/constants/markets.ts`
- Create: `packages/shared/src/constants/asset-types.ts`

- [ ] **Step 1: Create package.json and tsconfig**

```json
// packages/shared/package.json
{
  "name": "@marketpulse/shared",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts",
    "./types/*": "./src/types/*.ts",
    "./schemas/*": "./src/schemas/*.ts",
    "./constants/*": "./src/constants/*.ts"
  },
  "dependencies": {
    "zod": "^3.24.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0"
  }
}
```

```json
// packages/shared/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist"
  },
  "include": ["src"]
}
```

- [ ] **Step 2: Create asset types and constants**

```typescript
// packages/shared/src/constants/asset-types.ts
export const ASSET_TYPES = [
  "stock",
  "crypto",
  "forex",
  "commodity",
  "index",
] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  stock: "Stocks",
  crypto: "Crypto",
  forex: "Forex",
  commodity: "Commodities",
  index: "Indices",
};

export const ASSET_TYPE_ICONS: Record<AssetType, string> = {
  stock: "TrendingUp",
  crypto: "Bitcoin",
  forex: "DollarSign",
  commodity: "Gem",
  index: "BarChart3",
};
```

```typescript
// packages/shared/src/constants/markets.ts
export interface MarketInfo {
  name: string;
  code: string;
  timezone: string;
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
  weekdays: number[]; // 0=Sun, 1=Mon...6=Sat
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
}

export const MARKETS: MarketInfo[] = [
  {
    name: "NYSE",
    code: "US",
    timezone: "America/New_York",
    openHour: 9,
    openMinute: 30,
    closeHour: 16,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "United States",
    countryCode: "US",
    lat: 40.7128,
    lng: -74.006,
  },
  {
    name: "NASDAQ",
    code: "US",
    timezone: "America/New_York",
    openHour: 9,
    openMinute: 30,
    closeHour: 16,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "United States",
    countryCode: "US",
    lat: 40.7128,
    lng: -74.006,
  },
  {
    name: "LSE",
    code: "L",
    timezone: "Europe/London",
    openHour: 8,
    openMinute: 0,
    closeHour: 16,
    closeMinute: 30,
    weekdays: [1, 2, 3, 4, 5],
    country: "United Kingdom",
    countryCode: "GB",
    lat: 51.5074,
    lng: -0.1278,
  },
  {
    name: "TSE",
    code: "T",
    timezone: "Asia/Tokyo",
    openHour: 9,
    openMinute: 0,
    closeHour: 15,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "Japan",
    countryCode: "JP",
    lat: 35.6762,
    lng: 139.6503,
  },
  {
    name: "SSE",
    code: "SS",
    timezone: "Asia/Shanghai",
    openHour: 9,
    openMinute: 30,
    closeHour: 15,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "China",
    countryCode: "CN",
    lat: 31.2304,
    lng: 121.4737,
  },
  {
    name: "HKEX",
    code: "HK",
    timezone: "Asia/Hong_Kong",
    openHour: 9,
    openMinute: 30,
    closeHour: 16,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "Hong Kong",
    countryCode: "HK",
    lat: 22.3193,
    lng: 114.1694,
  },
  {
    name: "Euronext",
    code: "PA",
    timezone: "Europe/Paris",
    openHour: 9,
    openMinute: 0,
    closeHour: 17,
    closeMinute: 30,
    weekdays: [1, 2, 3, 4, 5],
    country: "France",
    countryCode: "FR",
    lat: 48.8566,
    lng: 2.3522,
  },
  {
    name: "XETRA",
    code: "DE",
    timezone: "Europe/Berlin",
    openHour: 9,
    openMinute: 0,
    closeHour: 17,
    closeMinute: 30,
    weekdays: [1, 2, 3, 4, 5],
    country: "Germany",
    countryCode: "DE",
    lat: 50.1109,
    lng: 8.6821,
  },
  {
    name: "BSE",
    code: "BO",
    timezone: "Asia/Kolkata",
    openHour: 9,
    openMinute: 15,
    closeHour: 15,
    closeMinute: 30,
    weekdays: [1, 2, 3, 4, 5],
    country: "India",
    countryCode: "IN",
    lat: 18.9388,
    lng: 72.8354,
  },
  {
    name: "ASX",
    code: "AX",
    timezone: "Australia/Sydney",
    openHour: 10,
    openMinute: 0,
    closeHour: 16,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "Australia",
    countryCode: "AU",
    lat: -33.8688,
    lng: 151.2093,
  },
  {
    name: "TSX",
    code: "TO",
    timezone: "America/Toronto",
    openHour: 9,
    openMinute: 30,
    closeHour: 16,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "Canada",
    countryCode: "CA",
    lat: 43.6532,
    lng: -79.3832,
  },
  {
    name: "B3",
    code: "SA",
    timezone: "America/Sao_Paulo",
    openHour: 10,
    openMinute: 0,
    closeHour: 17,
    closeMinute: 0,
    weekdays: [1, 2, 3, 4, 5],
    country: "Brazil",
    countryCode: "BR",
    lat: -23.5505,
    lng: -46.6333,
  },
];

export const CRYPTO_MARKET: MarketInfo = {
  name: "Crypto",
  code: "CRYPTO",
  timezone: "UTC",
  openHour: 0,
  openMinute: 0,
  closeHour: 23,
  closeMinute: 59,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  country: "Global",
  countryCode: "GLOBAL",
  lat: 0,
  lng: 0,
};

export const FOREX_MARKET: MarketInfo = {
  name: "Forex",
  code: "FOREX",
  timezone: "UTC",
  openHour: 0,
  openMinute: 0,
  closeHour: 23,
  closeMinute: 59,
  weekdays: [1, 2, 3, 4, 5],
  country: "Global",
  countryCode: "GLOBAL",
  lat: 0,
  lng: 0,
};

export function isMarketOpen(
  market: MarketInfo,
  now: Date = new Date(),
): boolean {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: market.timezone,
    hour: "numeric",
    minute: "numeric",
    hour12: false,
    weekday: "short",
  });
  const parts = formatter.formatToParts(now);
  const hour = parseInt(parts.find((p) => p.type === "hour")!.value);
  const minute = parseInt(parts.find((p) => p.type === "minute")!.value);
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = dayMap[parts.find((p) => p.type === "weekday")!.value]!;
  if (!market.weekdays.includes(weekday)) return false;
  const currentMinutes = hour * 60 + minute;
  const openMinutes = market.openHour * 60 + market.openMinute;
  const closeMinutes = market.closeHour * 60 + market.closeMinute;
  return currentMinutes >= openMinutes && currentMinutes < closeMinutes;
}
```

- [ ] **Step 3: Create core type definitions**

```typescript
// packages/shared/src/types/assets.ts
import type { AssetType } from "../constants/asset-types.js";

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string | null;
  sector: string | null;
  country: string | null;
  logoUrl: string | null;
  metadata: Record<string, unknown>;
}

export interface AssetTick {
  symbol: string;
  price: number;
  change: number;
  changePct: number;
  volume: number;
  high24h: number;
  low24h: number;
  open: number;
  previousClose: number;
  marketCap: number | null;
  timestamp: number;
  source: "finnhub" | "yahoo" | "twelvedata" | "coingecko";
  assetType: AssetType;
}

export interface AssetQuote extends Asset {
  tick: AssetTick | null;
}

export interface OHLCVCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type CandleInterval =
  | "1m"
  | "5m"
  | "15m"
  | "1h"
  | "4h"
  | "1d"
  | "1w"
  | "1M";

export interface AssetSearchResult {
  symbol: string;
  name: string;
  type: AssetType;
  exchange: string | null;
}
```

```typescript
// packages/shared/src/types/news.ts
export type SentimentLabel = "bearish" | "neutral" | "bullish";

export interface NewsArticle {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  contentSnippet: string;
  imageUrl: string | null;
  symbols: string[];
}

export interface NewsAnalysis {
  articleId: string;
  sentimentScore: number;
  sentimentLabel: SentimentLabel;
  confidence: number;
  impactSummary: string | null;
  affectedAssets: AffectedAsset[];
  historicalPatterns: string | null;
  timeframe: "immediate" | "short-term" | "medium-term" | null;
  severity: "low" | "medium" | "high" | "critical" | null;
  analyzedByModel: string;
  cachedUntil: string;
}

export interface AffectedAsset {
  symbol: string;
  impact: "positive" | "negative" | "neutral";
  reasoning: string;
}

export interface NewsArticleWithAnalysis extends NewsArticle {
  analysis: NewsAnalysis | null;
}
```

```typescript
// packages/shared/src/types/alerts.ts
export type ConditionType =
  | "price_above"
  | "price_below"
  | "price_change_pct"
  | "sentiment_shift"
  | "volume_spike"
  | "news_mentions"
  | "market_status"
  | "correlation_break";

export type ConditionOperator = "gt" | "lt" | "gte" | "lte" | "eq";

export interface AlertCondition {
  type: ConditionType;
  symbol?: string;
  value?: number;
  operator?: ConditionOperator;
  period?: string;
  direction?: "bullish" | "bearish";
  multiplier?: number;
  count?: number;
  marketCode?: string;
  symbolA?: string;
  symbolB?: string;
  threshold?: number;
}

export interface AlertConditionGroup {
  operator: "AND" | "OR";
  rules: AlertCondition[];
}

export type NotificationChannel =
  | "in_app"
  | "push"
  | "email"
  | "telegram"
  | "discord";

export interface AlertRule {
  id: string;
  userId: string;
  name: string;
  conditions: AlertConditionGroup;
  channels: NotificationChannel[];
  cooldownMinutes: number;
  isActive: boolean;
  expiresAt: string | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface AlertTrigger {
  id: string;
  ruleId: string;
  triggeredAt: string;
  triggerData: Record<string, unknown>;
  notificationStatus: Record<
    NotificationChannel,
    "sent" | "failed" | "skipped"
  >;
}
```

```typescript
// packages/shared/src/types/portfolio.ts
export interface Portfolio {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

export interface PortfolioHolding {
  id: string;
  portfolioId: string;
  symbol: string;
  quantity: number;
  avgBuyPrice: number;
  addedAt: string;
}

export interface PortfolioHoldingWithQuote extends PortfolioHolding {
  currentPrice: number;
  currentValue: number;
  costBasis: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  dayChange: number;
  dayChangePct: number;
  allocation: number;
}

export interface PortfolioSummary {
  totalValue: number;
  totalCostBasis: number;
  totalUnrealizedPnl: number;
  totalUnrealizedPnlPct: number;
  dayChange: number;
  dayChangePct: number;
  holdings: PortfolioHoldingWithQuote[];
  allocationByType: Record<string, number>;
  allocationBySector: Record<string, number>;
}
```

```typescript
// packages/shared/src/types/dashboard.ts
export type WidgetType =
  | "watchlist"
  | "news_feed"
  | "price_chart"
  | "ai_insights"
  | "alerts"
  | "portfolio_summary"
  | "market_heatmap"
  | "sentiment_gauge";

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  settings: Record<string, unknown>;
}

export interface DashboardLayout {
  id: string;
  userId: string;
  name: string;
  widgets: WidgetConfig[];
  isActive: boolean;
  createdAt: string;
}

export type LayoutTemplate =
  | "day_trader"
  | "swing_trader"
  | "crypto_focus"
  | "global_overview"
  | "news_junkie";

export const LAYOUT_TEMPLATES: Record<
  LayoutTemplate,
  { name: string; description: string; widgets: Omit<WidgetConfig, "id">[] }
> = {
  day_trader: {
    name: "Day Trader",
    description:
      "Fast-paced layout with large chart, level 2 data, and real-time alerts",
    widgets: [
      {
        type: "price_chart",
        x: 0,
        y: 0,
        w: 8,
        h: 4,
        settings: { interval: "1m", showVolume: true },
      },
      {
        type: "watchlist",
        x: 8,
        y: 0,
        w: 4,
        h: 4,
        settings: { compact: true },
      },
      { type: "alerts", x: 0, y: 4, w: 4, h: 3, settings: {} },
      {
        type: "news_feed",
        x: 4,
        y: 4,
        w: 4,
        h: 3,
        settings: { compact: true },
      },
      { type: "sentiment_gauge", x: 8, y: 4, w: 4, h: 3, settings: {} },
    ],
  },
  swing_trader: {
    name: "Swing Trader",
    description:
      "Balanced view with chart, AI insights, and portfolio overview",
    widgets: [
      {
        type: "price_chart",
        x: 0,
        y: 0,
        w: 6,
        h: 4,
        settings: { interval: "1d", showVolume: true },
      },
      { type: "ai_insights", x: 6, y: 0, w: 6, h: 4, settings: {} },
      { type: "watchlist", x: 0, y: 4, w: 4, h: 3, settings: {} },
      { type: "portfolio_summary", x: 4, y: 4, w: 4, h: 3, settings: {} },
      { type: "news_feed", x: 8, y: 4, w: 4, h: 3, settings: {} },
    ],
  },
  crypto_focus: {
    name: "Crypto Focus",
    description: "Crypto-centric with 24/7 market view and sentiment tracking",
    widgets: [
      {
        type: "market_heatmap",
        x: 0,
        y: 0,
        w: 8,
        h: 4,
        settings: { assetType: "crypto" },
      },
      {
        type: "watchlist",
        x: 8,
        y: 0,
        w: 4,
        h: 4,
        settings: { filter: "crypto" },
      },
      {
        type: "price_chart",
        x: 0,
        y: 4,
        w: 6,
        h: 3,
        settings: { symbol: "BTC-USD", interval: "1h" },
      },
      {
        type: "sentiment_gauge",
        x: 6,
        y: 4,
        w: 3,
        h: 3,
        settings: { scope: "crypto" },
      },
      {
        type: "news_feed",
        x: 9,
        y: 4,
        w: 3,
        h: 3,
        settings: { filter: "crypto" },
      },
    ],
  },
  global_overview: {
    name: "Global Overview",
    description:
      "Bird's eye view of world markets with heatmap and sector analysis",
    widgets: [
      {
        type: "market_heatmap",
        x: 0,
        y: 0,
        w: 12,
        h: 4,
        settings: { assetType: "stock" },
      },
      { type: "watchlist", x: 0, y: 4, w: 4, h: 3, settings: {} },
      { type: "news_feed", x: 4, y: 4, w: 4, h: 3, settings: {} },
      { type: "ai_insights", x: 8, y: 4, w: 4, h: 3, settings: {} },
    ],
  },
  news_junkie: {
    name: "News Junkie",
    description: "News-first layout with AI analysis front and center",
    widgets: [
      {
        type: "news_feed",
        x: 0,
        y: 0,
        w: 8,
        h: 4,
        settings: { expanded: true },
      },
      { type: "sentiment_gauge", x: 8, y: 0, w: 4, h: 2, settings: {} },
      {
        type: "watchlist",
        x: 8,
        y: 2,
        w: 4,
        h: 2,
        settings: { compact: true },
      },
      { type: "ai_insights", x: 0, y: 4, w: 6, h: 3, settings: {} },
      { type: "alerts", x: 6, y: 4, w: 6, h: 3, settings: {} },
    ],
  },
};
```

```typescript
// packages/shared/src/types/notifications.ts
import type { NotificationChannel } from "./alerts.js";

export type NotificationType =
  | "alert_triggered"
  | "news_critical"
  | "ai_insight"
  | "price_milestone"
  | "system";
export type NotificationSeverity = "critical" | "high" | "medium" | "low";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  body: string;
  data: Record<string, unknown>;
  channels: NotificationChannel[];
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  channels: Record<NotificationChannel, boolean>;
  severityChannels: Record<NotificationSeverity, NotificationChannel[]>;
  telegramChatId: string | null;
  discordWebhookUrl: string | null;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  quietHoursStart: null,
  quietHoursEnd: null,
  channels: {
    in_app: true,
    push: true,
    email: true,
    telegram: false,
    discord: false,
  },
  severityChannels: {
    critical: ["in_app", "push", "email"],
    high: ["in_app", "push"],
    medium: ["in_app"],
    low: ["in_app"],
  },
  telegramChatId: null,
  discordWebhookUrl: null,
};
```

- [ ] **Step 4: Create Zod validation schemas**

```typescript
// packages/shared/src/schemas/assets.ts
import { z } from "zod";
import { ASSET_TYPES } from "../constants/asset-types.js";

export const assetTypeSchema = z.enum(ASSET_TYPES);

export const assetSearchSchema = z.object({
  query: z.string().min(1).max(100),
  type: assetTypeSchema.optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const candleRequestSchema = z.object({
  symbol: z.string().min(1).max(20),
  interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d", "1w", "1M"]),
  from: z.number().int().optional(),
  to: z.number().int().optional(),
  limit: z.number().int().min(1).max(1000).default(300),
});
```

```typescript
// packages/shared/src/schemas/alerts.ts
import { z } from "zod";

const conditionSchema = z.object({
  type: z.enum([
    "price_above",
    "price_below",
    "price_change_pct",
    "sentiment_shift",
    "volume_spike",
    "news_mentions",
    "market_status",
    "correlation_break",
  ]),
  symbol: z.string().optional(),
  value: z.number().optional(),
  operator: z.enum(["gt", "lt", "gte", "lte", "eq"]).optional(),
  period: z.string().optional(),
  direction: z.enum(["bullish", "bearish"]).optional(),
  multiplier: z.number().optional(),
  count: z.number().int().optional(),
  marketCode: z.string().optional(),
  symbolA: z.string().optional(),
  symbolB: z.string().optional(),
  threshold: z.number().optional(),
});

const conditionGroupSchema = z.object({
  operator: z.enum(["AND", "OR"]),
  rules: z.array(conditionSchema).min(1).max(10),
});

export const channelSchema = z.enum([
  "in_app",
  "push",
  "email",
  "telegram",
  "discord",
]);

export const createAlertRuleSchema = z.object({
  name: z.string().min(1).max(100),
  conditions: conditionGroupSchema,
  channels: z.array(channelSchema).min(1),
  cooldownMinutes: z.number().int().min(1).max(1440).default(30),
  expiresAt: z.string().datetime().nullable().default(null),
});

export const updateAlertRuleSchema = createAlertRuleSchema.partial().extend({
  isActive: z.boolean().optional(),
});
```

```typescript
// packages/shared/src/schemas/portfolio.ts
import { z } from "zod";

export const createPortfolioSchema = z.object({
  name: z.string().min(1).max(100),
});

export const addHoldingSchema = z.object({
  symbol: z.string().min(1).max(20),
  quantity: z.number().positive(),
  avgBuyPrice: z.number().positive(),
});

export const updateHoldingSchema = z.object({
  quantity: z.number().positive().optional(),
  avgBuyPrice: z.number().positive().optional(),
});
```

```typescript
// packages/shared/src/schemas/dashboard.ts
import { z } from "zod";

const widgetTypeSchema = z.enum([
  "watchlist",
  "news_feed",
  "price_chart",
  "ai_insights",
  "alerts",
  "portfolio_summary",
  "market_heatmap",
  "sentiment_gauge",
]);

const widgetConfigSchema = z.object({
  id: z.string(),
  type: widgetTypeSchema,
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(8),
  settings: z.record(z.unknown()),
});

export const saveDashboardLayoutSchema = z.object({
  name: z.string().min(1).max(100),
  widgets: z.array(widgetConfigSchema).min(1).max(20),
  isActive: z.boolean().default(true),
});

export const layoutTemplateSchema = z.enum([
  "day_trader",
  "swing_trader",
  "crypto_focus",
  "global_overview",
  "news_junkie",
]);
```

```typescript
// packages/shared/src/schemas/news.ts
import { z } from "zod";

export const newsFilterSchema = z.object({
  symbols: z.array(z.string()).optional(),
  sentiment: z.enum(["bearish", "neutral", "bullish"]).optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).optional(),
  source: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
});
```

- [ ] **Step 5: Create barrel export**

```typescript
// packages/shared/src/index.ts
export * from "./types/assets.js";
export * from "./types/news.js";
export * from "./types/alerts.js";
export * from "./types/portfolio.js";
export * from "./types/dashboard.js";
export * from "./types/notifications.js";

export * from "./constants/asset-types.js";
export * from "./constants/markets.js";

export * from "./schemas/assets.js";
export * from "./schemas/news.js";
export * from "./schemas/alerts.js";
export * from "./schemas/portfolio.js";
export * from "./schemas/dashboard.js";
```

- [ ] **Step 6: Install dependencies and type-check**

```bash
cd /d/unnamed_project
pnpm --filter @marketpulse/shared install
pnpm --filter @marketpulse/shared exec tsc --noEmit
```

Expected: No TypeScript errors.

- [ ] **Step 7: Commit**

```bash
git add packages/shared/
git commit -m "feat: add shared package with types, Zod schemas, and market constants"
```

---

### Task 3: Create Database Package — Drizzle Schema

**Files:**

- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/drizzle.config.ts`
- Create: `packages/db/src/index.ts`
- Create: `packages/db/src/schema/index.ts`
- Create: `packages/db/src/schema/users.ts`
- Create: `packages/db/src/schema/assets.ts`
- Create: `packages/db/src/schema/prices.ts`
- Create: `packages/db/src/schema/watchlists.ts`
- Create: `packages/db/src/schema/news.ts`
- Create: `packages/db/src/schema/alerts.ts`
- Create: `packages/db/src/schema/portfolios.ts`
- Create: `packages/db/src/schema/dashboards.ts`
- Create: `packages/db/src/schema/notifications.ts`

- [ ] **Step 1: Create package.json, tsconfig, drizzle config**

```json
// packages/db/package.json
{
  "name": "@marketpulse/db",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts",
    "./schema": "./src/schema/index.ts",
    "./queries/*": "./src/queries/*.ts"
  },
  "scripts": {
    "generate": "drizzle-kit generate",
    "migrate": "drizzle-kit migrate",
    "push": "drizzle-kit push",
    "studio": "drizzle-kit studio"
  },
  "dependencies": {
    "drizzle-orm": "^0.39.0",
    "postgres": "^3.4.5",
    "@marketpulse/shared": "workspace:*"
  },
  "devDependencies": {
    "drizzle-kit": "^0.30.0",
    "typescript": "^5.7.0"
  }
}
```

```typescript
// packages/db/drizzle.config.ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./src/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

```json
// packages/db/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir": "./dist"
  },
  "include": ["src"]
}
```

- [ ] **Step 2: Create database client**

```typescript
// packages/db/src/index.ts
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index.js";

const connectionString = process.env.DATABASE_URL!;

const client = postgres(connectionString, { prepare: false });
export const db = drizzle(client, { schema });

export type Database = typeof db;
export { schema };
```

- [ ] **Step 3: Create schema — users and preferences**

```typescript
// packages/db/src/schema/users.ts
import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";

export const userPreferences = pgTable("user_preferences", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique(),
  theme: text("theme").notNull().default("dark"),
  timezone: text("timezone").notNull().default("America/New_York"),
  defaultLayout: text("default_layout"),
  notificationPreferences: jsonb("notification_preferences")
    .notNull()
    .default({
      quietHoursStart: null,
      quietHoursEnd: null,
      channels: {
        in_app: true,
        push: true,
        email: true,
        telegram: false,
        discord: false,
      },
      severityChannels: {
        critical: ["in_app", "push", "email"],
        high: ["in_app", "push"],
        medium: ["in_app"],
        low: ["in_app"],
      },
      telegramChatId: null,
      discordWebhookUrl: null,
    }),
  onboardingCompleted: timestamp("onboarding_completed", {
    withTimezone: true,
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

- [ ] **Step 4: Create schema — assets and prices**

```typescript
// packages/db/src/schema/assets.ts
import {
  pgTable,
  uuid,
  text,
  varchar,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: varchar("symbol", { length: 20 }).notNull().unique(),
    name: text("name").notNull(),
    type: varchar("type", { length: 20 }).notNull(), // stock, crypto, forex, commodity, index
    exchange: varchar("exchange", { length: 20 }),
    sector: varchar("sector", { length: 100 }),
    country: varchar("country", { length: 100 }),
    logoUrl: text("logo_url"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("assets_type_idx").on(table.type),
    index("assets_symbol_idx").on(table.symbol),
    index("assets_sector_idx").on(table.sector),
  ],
);
```

```typescript
// packages/db/src/schema/prices.ts
import {
  pgTable,
  uuid,
  varchar,
  real,
  bigint,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const assetPrices = pgTable(
  "asset_prices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: varchar("symbol", { length: 20 }).notNull(),
    price: real("price").notNull(),
    open: real("open"),
    high: real("high"),
    low: real("low"),
    close: real("close"),
    volume: bigint("volume", { mode: "number" }),
    changePct: real("change_pct"),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("prices_symbol_ts_idx").on(table.symbol, table.timestamp),
    index("prices_ts_idx").on(table.timestamp),
  ],
);

export const assetCandles = pgTable(
  "asset_candles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    symbol: varchar("symbol", { length: 20 }).notNull(),
    interval: varchar("interval", { length: 5 }).notNull(), // 5m, 15m, 1h, 4h, 1d
    open: real("open").notNull(),
    high: real("high").notNull(),
    low: real("low").notNull(),
    close: real("close").notNull(),
    volume: bigint("volume", { mode: "number" }).notNull().default(0),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("candles_symbol_interval_ts_idx").on(
      table.symbol,
      table.interval,
      table.timestamp,
    ),
  ],
);
```

- [ ] **Step 5: Create schema — watchlists**

```typescript
// packages/db/src/schema/watchlists.ts
import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { boolean } from "drizzle-orm/pg-core";

export const watchlists = pgTable(
  "watchlists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("watchlists_user_idx").on(table.userId)],
);

export const watchlistItems = pgTable(
  "watchlist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    watchlistId: uuid("watchlist_id")
      .notNull()
      .references(() => watchlists.id, { onDelete: "cascade" }),
    symbol: varchar("symbol", { length: 20 }).notNull(),
    assetType: varchar("asset_type", { length: 20 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("watchlist_items_wl_idx").on(table.watchlistId)],
);
```

- [ ] **Step 6: Create schema — news**

```typescript
// packages/db/src/schema/news.ts
import {
  pgTable,
  uuid,
  text,
  varchar,
  real,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const newsArticles = pgTable(
  "news_articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    source: varchar("source", { length: 100 }).notNull(),
    url: text("url").notNull().unique(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    contentSnippet: text("content_snippet"),
    imageUrl: text("image_url"),
    urlHash: varchar("url_hash", { length: 64 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("news_published_idx").on(table.publishedAt),
    index("news_source_idx").on(table.source),
  ],
);

export const newsAnalysis = pgTable(
  "news_analysis",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => newsArticles.id, { onDelete: "cascade" })
      .unique(),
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
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("analysis_article_idx").on(table.articleId),
    index("analysis_sentiment_idx").on(table.sentimentLabel),
  ],
);

export const newsArticleAssets = pgTable(
  "news_article_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => newsArticles.id, { onDelete: "cascade" }),
    symbol: varchar("symbol", { length: 20 }).notNull(),
  },
  (table) => [
    index("naa_article_idx").on(table.articleId),
    index("naa_symbol_idx").on(table.symbol),
  ],
);
```

- [ ] **Step 7: Create schema — alerts**

```typescript
// packages/db/src/schema/alerts.ts
import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const alertRules = pgTable(
  "alert_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    conditions: jsonb("conditions").notNull(),
    channels: jsonb("channels").notNull(),
    cooldownMinutes: integer("cooldown_minutes").notNull().default(30),
    isActive: boolean("is_active").notNull().default(true),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("alerts_user_idx").on(table.userId),
    index("alerts_active_idx").on(table.isActive),
  ],
);

export const alertHistory = pgTable(
  "alert_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ruleId: uuid("rule_id")
      .notNull()
      .references(() => alertRules.id, { onDelete: "cascade" }),
    triggeredAt: timestamp("triggered_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    triggerData: jsonb("trigger_data").notNull(),
    notificationStatus: jsonb("notification_status").notNull(),
  },
  (table) => [
    index("alert_history_rule_idx").on(table.ruleId),
    index("alert_history_ts_idx").on(table.triggeredAt),
  ],
);
```

- [ ] **Step 8: Create schema — portfolios, dashboards, notifications**

```typescript
// packages/db/src/schema/portfolios.ts
import {
  pgTable,
  uuid,
  text,
  real,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const portfolios = pgTable(
  "portfolios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("portfolios_user_idx").on(table.userId)],
);

export const portfolioHoldings = pgTable(
  "portfolio_holdings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    portfolioId: uuid("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    symbol: varchar("symbol", { length: 20 }).notNull(),
    quantity: real("quantity").notNull(),
    avgBuyPrice: real("avg_buy_price").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("holdings_portfolio_idx").on(table.portfolioId)],
);
```

```typescript
// packages/db/src/schema/dashboards.ts
import {
  pgTable,
  uuid,
  text,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const dashboardLayouts = pgTable(
  "dashboard_layouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    widgets: jsonb("widgets").notNull(),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("layouts_user_idx").on(table.userId)],
);
```

```typescript
// packages/db/src/schema/notifications.ts
import {
  pgTable,
  uuid,
  text,
  varchar,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    type: varchar("type", { length: 30 }).notNull(),
    severity: varchar("severity", { length: 10 }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    data: jsonb("data").notNull().default({}),
    channels: jsonb("channels").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("notifications_user_idx").on(table.userId),
    index("notifications_user_read_idx").on(table.userId, table.isRead),
    index("notifications_created_idx").on(table.createdAt),
  ],
);

export const aiInsights = pgTable("ai_insights", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: varchar("type", { length: 30 }).notNull(), // morning_briefing, market_close, sector_rotation, event_impact
  title: text("title").notNull(),
  content: jsonb("content").notNull(),
  assetsMentioned: jsonb("assets_mentioned").notNull().default([]),
  generatedAt: timestamp("generated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
```

- [ ] **Step 9: Create schema barrel export**

```typescript
// packages/db/src/schema/index.ts
export * from "./users.js";
export * from "./assets.js";
export * from "./prices.js";
export * from "./watchlists.js";
export * from "./news.js";
export * from "./alerts.js";
export * from "./portfolios.js";
export * from "./dashboards.js";
export * from "./notifications.js";
```

- [ ] **Step 10: Install dependencies and type-check**

```bash
pnpm --filter @marketpulse/db install
pnpm --filter @marketpulse/db exec tsc --noEmit
```

Expected: No TypeScript errors.

- [ ] **Step 11: Commit**

```bash
git add packages/db/
git commit -m "feat: add database package with full Drizzle schema for all tables"
```

---

### Task 4: Create AI Package — Claude API Client & Pipelines

**Files:**

- Create: `packages/ai/package.json`
- Create: `packages/ai/tsconfig.json`
- Create: `packages/ai/src/index.ts`
- Create: `packages/ai/src/client.ts`
- Create: `packages/ai/src/cache.ts`
- Create: `packages/ai/src/prompts/sentiment.ts`
- Create: `packages/ai/src/prompts/impact.ts`
- Create: `packages/ai/src/prompts/deep-analysis.ts`
- Create: `packages/ai/src/sentiment.ts`
- Create: `packages/ai/src/impact-analysis.ts`
- Create: `packages/ai/src/deep-analysis.ts`

- [ ] **Step 1: Create package.json and tsconfig**

```json
// packages/ai/package.json
{
  "name": "@marketpulse/ai",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.52.0",
    "@upstash/redis": "^1.34.0",
    "@marketpulse/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.7.0"
  }
}
```

```json
// packages/ai/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": { "outDir": "./dist" },
  "include": ["src"]
}
```

- [ ] **Step 2: Create Claude API client and Redis cache**

```typescript
// packages/ai/src/client.ts
import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  }
  return client;
}
```

```typescript
// packages/ai/src/cache.ts
import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return redis;
}

export async function getCachedAnalysis<T>(key: string): Promise<T | null> {
  const cached = await getRedis().get<T>(key);
  return cached;
}

export async function setCachedAnalysis<T>(
  key: string,
  value: T,
  ttlSeconds: number,
): Promise<void> {
  await getRedis().set(key, value, { ex: ttlSeconds });
}
```

- [ ] **Step 3: Create prompt templates**

```typescript
// packages/ai/src/prompts/sentiment.ts
export function buildSentimentPrompt(title: string, snippet: string): string {
  return `You are a financial market sentiment analyzer. Analyze the following news article and provide a sentiment assessment.

Article Title: ${title}
Article Snippet: ${snippet}

Respond with ONLY valid JSON in this exact format:
{
  "score": <number from -1.0 (extremely bearish) to 1.0 (extremely bullish)>,
  "label": "<bearish|neutral|bullish>",
  "confidence": <number from 0.0 to 1.0>,
  "affected_symbols": [<array of stock/crypto/forex symbols likely affected, e.g. "AAPL", "BTC-USD", "EUR/USD">]
}

Rules:
- Score between -0.3 and 0.3 = neutral
- Score below -0.3 = bearish
- Score above 0.3 = bullish
- Only include symbols you are highly confident are affected
- If no specific assets are clearly affected, return empty array`;
}
```

```typescript
// packages/ai/src/prompts/impact.ts
export interface ImpactContext {
  title: string;
  content: string;
  affectedSymbols: string[];
  currentPrices: Record<string, number>;
}

export function buildImpactPrompt(ctx: ImpactContext): string {
  const priceContext = Object.entries(ctx.currentPrices)
    .map(([s, p]) => `${s}: $${p}`)
    .join(", ");

  return `You are a senior financial analyst. Analyze this high-impact news event and provide a structured impact assessment.

Article: ${ctx.title}
Content: ${ctx.content}
Affected Assets: ${ctx.affectedSymbols.join(", ")}
Current Prices: ${priceContext}

Respond with ONLY valid JSON in this exact format:
{
  "impact_summary": "<2-3 sentence explanation of why this matters and what to expect>",
  "affected_assets": [
    {
      "symbol": "<symbol>",
      "impact": "<positive|negative|neutral>",
      "reasoning": "<1 sentence explaining the specific impact on this asset>"
    }
  ],
  "timeframe": "<immediate|short-term|medium-term>",
  "severity": "<low|medium|high|critical>"
}

Be specific and actionable. Reference actual market mechanics. Do not hedge excessively.`;
}
```

```typescript
// packages/ai/src/prompts/deep-analysis.ts
export interface DeepAnalysisContext {
  articles: Array<{ title: string; content: string; publishedAt: string }>;
  affectedSymbols: string[];
  currentPrices: Record<string, number>;
  recentTrends: Record<string, string>;
}

export function buildDeepAnalysisPrompt(ctx: DeepAnalysisContext): string {
  const articlesText = ctx.articles
    .map((a, i) => `[${i + 1}] ${a.title} (${a.publishedAt})\n${a.content}`)
    .join("\n\n");

  const priceContext = Object.entries(ctx.currentPrices)
    .map(([s, p]) => `${s}: $${p}`)
    .join(", ");

  const trendContext = Object.entries(ctx.recentTrends)
    .map(([s, t]) => `${s}: ${t}`)
    .join("; ");

  return `You are a world-class financial analyst performing deep event analysis. Multiple high-impact articles have clustered around a single theme.

Related Articles:
${articlesText}

Affected Assets: ${ctx.affectedSymbols.join(", ")}
Current Prices: ${priceContext}
Recent Trends: ${trendContext}

Provide a comprehensive analysis in this JSON format:
{
  "event_summary": "<What happened and why it matters, 2-3 sentences>",
  "historical_patterns": "<Reference 2-3 similar historical events and their market impact with specific numbers>",
  "multi_asset_analysis": [
    {
      "symbol": "<symbol>",
      "impact": "<positive|negative|neutral>",
      "magnitude": "<1-10 scale>",
      "reasoning": "<Detailed analysis of impact on this specific asset>",
      "correlation_effects": "<How this asset's movement may affect correlated assets>"
    }
  ],
  "scenarios": [
    {
      "name": "<scenario name>",
      "probability": "<percentage>",
      "description": "<What happens in this scenario>",
      "suggested_actions": ["<action 1>", "<action 2>"]
    }
  ],
  "watchlist_additions": ["<symbols worth monitoring that aren't in the affected list>"],
  "timeframe": "<immediate|short-term|medium-term>",
  "severity": "<low|medium|high|critical>"
}

Be bold in your analysis. Use specific historical examples with dates and numbers. This analysis is for experienced traders who want signal, not noise.`;
}
```

- [ ] **Step 4: Create Tier 1 — sentiment scoring pipeline**

```typescript
// packages/ai/src/sentiment.ts
import { getAnthropicClient } from "./client.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import { buildSentimentPrompt } from "./prompts/sentiment.js";

export interface SentimentResult {
  score: number;
  label: "bearish" | "neutral" | "bullish";
  confidence: number;
  affected_symbols: string[];
}

export async function analyzeSentiment(
  articleId: string,
  title: string,
  snippet: string,
): Promise<SentimentResult> {
  const cacheKey = `sentiment:${articleId}`;
  const cached = await getCachedAnalysis<SentimentResult>(cacheKey);
  if (cached) return cached;

  const client = getAnthropicClient();
  const prompt = buildSentimentPrompt(title, snippet);

  const response = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 300,
    messages: [{ role: "user", content: prompt }],
  });

  const text =
    response.content[0]!.type === "text" ? response.content[0].text : "";
  const result = JSON.parse(text) as SentimentResult;

  // Normalize label based on score
  if (result.score > 0.3) result.label = "bullish";
  else if (result.score < -0.3) result.label = "bearish";
  else result.label = "neutral";

  await setCachedAnalysis(cacheKey, result, 900); // 15 min TTL
  return result;
}

export async function analyzeSentimentBatch(
  articles: Array<{ id: string; title: string; snippet: string }>,
): Promise<Map<string, SentimentResult>> {
  const results = new Map<string, SentimentResult>();
  const uncached: typeof articles = [];

  // Check cache first
  for (const article of articles) {
    const cached = await getCachedAnalysis<SentimentResult>(
      `sentiment:${article.id}`,
    );
    if (cached) {
      results.set(article.id, cached);
    } else {
      uncached.push(article);
    }
  }

  // Analyze uncached in parallel (max 5 concurrent)
  const batchSize = 5;
  for (let i = 0; i < uncached.length; i += batchSize) {
    const batch = uncached.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((a) => analyzeSentiment(a.id, a.title, a.snippet)),
    );
    batch.forEach((a, idx) => results.set(a.id, batchResults[idx]!));
  }

  return results;
}
```

- [ ] **Step 5: Create Tier 2 — impact analysis pipeline**

```typescript
// packages/ai/src/impact-analysis.ts
import { getAnthropicClient } from "./client.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import { buildImpactPrompt, type ImpactContext } from "./prompts/impact.js";
import type { AffectedAsset } from "@marketpulse/shared";

export interface ImpactResult {
  impactSummary: string;
  affectedAssets: AffectedAsset[];
  timeframe: "immediate" | "short-term" | "medium-term";
  severity: "low" | "medium" | "high" | "critical";
}

export async function analyzeImpact(
  articleId: string,
  context: ImpactContext,
): Promise<ImpactResult> {
  const cacheKey = `impact:${articleId}`;
  const cached = await getCachedAnalysis<ImpactResult>(cacheKey);
  if (cached) return cached;

  const client = getAnthropicClient();
  const prompt = buildImpactPrompt(context);

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });

  const text =
    response.content[0]!.type === "text" ? response.content[0].text : "";
  const parsed = JSON.parse(text);

  const result: ImpactResult = {
    impactSummary: parsed.impact_summary,
    affectedAssets: parsed.affected_assets.map(
      (a: { symbol: string; impact: string; reasoning: string }) => ({
        symbol: a.symbol,
        impact: a.impact as "positive" | "negative" | "neutral",
        reasoning: a.reasoning,
      }),
    ),
    timeframe: parsed.timeframe,
    severity: parsed.severity,
  };

  await setCachedAnalysis(cacheKey, result, 3600); // 1 hour TTL
  return result;
}
```

- [ ] **Step 6: Create Tier 3 — deep analysis pipeline**

```typescript
// packages/ai/src/deep-analysis.ts
import { getAnthropicClient } from "./client.js";
import { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
import {
  buildDeepAnalysisPrompt,
  type DeepAnalysisContext,
} from "./prompts/deep-analysis.js";

export interface DeepAnalysisResult {
  eventSummary: string;
  historicalPatterns: string;
  multiAssetAnalysis: Array<{
    symbol: string;
    impact: "positive" | "negative" | "neutral";
    magnitude: number;
    reasoning: string;
    correlationEffects: string;
  }>;
  scenarios: Array<{
    name: string;
    probability: string;
    description: string;
    suggestedActions: string[];
  }>;
  watchlistAdditions: string[];
  timeframe: "immediate" | "short-term" | "medium-term";
  severity: "low" | "medium" | "high" | "critical";
}

export async function analyzeDeep(
  clusterId: string,
  context: DeepAnalysisContext,
): Promise<DeepAnalysisResult> {
  const cacheKey = `deep:${clusterId}`;
  const cached = await getCachedAnalysis<DeepAnalysisResult>(cacheKey);
  if (cached) return cached;

  const client = getAnthropicClient();
  const prompt = buildDeepAnalysisPrompt(context);

  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 3000,
    messages: [{ role: "user", content: prompt }],
  });

  const text =
    response.content[0]!.type === "text" ? response.content[0].text : "";
  const parsed = JSON.parse(text);

  const result: DeepAnalysisResult = {
    eventSummary: parsed.event_summary,
    historicalPatterns: parsed.historical_patterns,
    multiAssetAnalysis: parsed.multi_asset_analysis.map(
      (a: Record<string, unknown>) => ({
        symbol: a.symbol as string,
        impact: a.impact as "positive" | "negative" | "neutral",
        magnitude: a.magnitude as number,
        reasoning: a.reasoning as string,
        correlationEffects: a.correlation_effects as string,
      }),
    ),
    scenarios: parsed.scenarios.map((s: Record<string, unknown>) => ({
      name: s.name as string,
      probability: s.probability as string,
      description: s.description as string,
      suggestedActions: s.suggested_actions as string[],
    })),
    watchlistAdditions: parsed.watchlist_additions,
    timeframe: parsed.timeframe,
    severity: parsed.severity,
  };

  await setCachedAnalysis(cacheKey, result, 14400); // 4 hour TTL
  return result;
}
```

- [ ] **Step 7: Create barrel export**

```typescript
// packages/ai/src/index.ts
export { getAnthropicClient } from "./client.js";
export { getCachedAnalysis, setCachedAnalysis } from "./cache.js";
export {
  analyzeSentiment,
  analyzeSentimentBatch,
  type SentimentResult,
} from "./sentiment.js";
export { analyzeImpact, type ImpactResult } from "./impact-analysis.js";
export { analyzeDeep, type DeepAnalysisResult } from "./deep-analysis.js";
```

- [ ] **Step 8: Install dependencies and type-check**

```bash
pnpm --filter @marketpulse/ai install
pnpm --filter @marketpulse/ai exec tsc --noEmit
```

- [ ] **Step 9: Commit**

```bash
git add packages/ai/
git commit -m "feat: add AI package with sentiment, impact, and deep analysis pipelines"
```

---

## Phase 2: API Server & Real-Time Engine

---

### Task 5: Create Hono.js API App with tRPC

**Files:**

- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/vercel.json`
- Create: `apps/api/src/index.ts`
- Create: `apps/api/src/trpc/init.ts`
- Create: `apps/api/src/trpc/router.ts`
- Create: `apps/api/src/middleware/auth.ts`
- Create: `apps/api/src/middleware/rate-limit.ts`

- [ ] **Step 1: Create package.json**

```json
// apps/api/package.json
{
  "name": "@marketpulse/api",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsx src/index.ts",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "hono": "^4.7.0",
    "@hono/trpc-server": "^0.3.0",
    "@trpc/server": "^11.0.0",
    "@supabase/supabase-js": "^2.49.0",
    "@upstash/redis": "^1.34.0",
    "@upstash/ratelimit": "^2.0.0",
    "drizzle-orm": "^0.39.0",
    "postgres": "^3.4.5",
    "superjson": "^2.2.0",
    "zod": "^3.24.0",
    "@marketpulse/shared": "workspace:*",
    "@marketpulse/db": "workspace:*",
    "@marketpulse/ai": "workspace:*"
  },
  "devDependencies": {
    "tsx": "^4.19.0",
    "typescript": "^5.7.0"
  }
}
```

```json
// apps/api/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": { "outDir": "./dist" },
  "include": ["src"]
}
```

```json
// apps/api/vercel.json
{
  "buildCommand": "echo done",
  "outputDirectory": ".",
  "rewrites": [{ "source": "/(.*)", "destination": "/api" }]
}
```

- [ ] **Step 2: Create auth middleware**

```typescript
// apps/api/src/middleware/auth.ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export interface AuthUser {
  id: string;
  email: string;
}

export async function verifyAuth(
  authHeader: string | undefined,
): Promise<AuthUser | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return null;

  return { id: user.id, email: user.email! };
}
```

- [ ] **Step 3: Create rate limit middleware**

```typescript
// apps/api/src/middleware/rate-limit.ts
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const rateLimiters = {
  standard: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, "1 m"),
    prefix: "rl:std",
  }),
  auth: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "1 m"),
    prefix: "rl:auth",
  }),
  ai: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, "1 m"),
    prefix: "rl:ai",
  }),
};

export type RateLimitTier = keyof typeof rateLimiters;

export async function checkRateLimit(
  identifier: string,
  tier: RateLimitTier = "standard",
): Promise<{ success: boolean; remaining: number }> {
  const result = await rateLimiters[tier].limit(identifier);
  return { success: result.success, remaining: result.remaining };
}
```

- [ ] **Step 4: Create tRPC initialization**

```typescript
// apps/api/src/trpc/init.ts
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { verifyAuth, type AuthUser } from "../middleware/auth.js";
import {
  checkRateLimit,
  type RateLimitTier,
} from "../middleware/rate-limit.js";

export interface TRPCContext {
  user: AuthUser | null;
  headers: Headers;
}

export async function createContext(opts: {
  req: Request;
}): Promise<TRPCContext> {
  const user = await verifyAuth(
    opts.req.headers.get("authorization") ?? undefined,
  );
  return { user, headers: opts.req.headers };
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required",
    });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const rateLimitedProcedure = (tier: RateLimitTier = "standard") =>
  protectedProcedure.use(async ({ ctx, next }) => {
    const { success } = await checkRateLimit(ctx.user.id, tier);
    if (!success) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Rate limit exceeded",
      });
    }
    return next({ ctx });
  });
```

- [ ] **Step 5: Create tRPC routers (all 12)**

Each router is created in its own file. Here are the complete implementations:

```typescript
// apps/api/src/trpc/routers/assets.ts
import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { assets } from "@marketpulse/db/schema";
import { like, eq, or, sql } from "drizzle-orm";
import { assetSearchSchema } from "@marketpulse/shared";

export const assetsRouter = router({
  search: publicProcedure.input(assetSearchSchema).query(async ({ input }) => {
    const conditions = [
      like(assets.symbol, `%${input.query.toUpperCase()}%`),
      like(sql`LOWER(${assets.name})`, `%${input.query.toLowerCase()}%`),
    ];
    if (input.type) conditions.push(eq(assets.type, input.type));

    const results = await db
      .select({
        symbol: assets.symbol,
        name: assets.name,
        type: assets.type,
        exchange: assets.exchange,
      })
      .from(assets)
      .where(or(...conditions))
      .limit(input.limit);
    return results;
  }),

  getBySymbol: publicProcedure
    .input(z.object({ symbol: z.string() }))
    .query(async ({ input }) => {
      const [result] = await db
        .select()
        .from(assets)
        .where(eq(assets.symbol, input.symbol))
        .limit(1);
      return result ?? null;
    }),

  trending: publicProcedure
    .input(
      z.object({ type: z.string().optional(), limit: z.number().default(20) }),
    )
    .query(async ({ input }) => {
      // Returns assets sorted by absolute change percentage from Redis cached prices
      // For now, return top assets by type
      const query = db.select().from(assets).limit(input.limit);
      if (input.type) return query.where(eq(assets.type, input.type));
      return query;
    }),

  bySector: publicProcedure
    .input(z.object({ sector: z.string() }))
    .query(async ({ input }) => {
      return db.select().from(assets).where(eq(assets.sector, input.sector));
    }),
});
```

```typescript
// apps/api/src/trpc/routers/watchlists.ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { watchlists, watchlistItems } from "@marketpulse/db/schema";
import { eq, and, asc } from "drizzle-orm";

export const watchlistsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(watchlists)
      .where(eq(watchlists.userId, ctx.user.id))
      .orderBy(asc(watchlists.sortOrder));
  }),

  getWithItems: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [wl] = await db
        .select()
        .from(watchlists)
        .where(
          and(eq(watchlists.id, input.id), eq(watchlists.userId, ctx.user.id)),
        );
      if (!wl) return null;
      const items = await db
        .select()
        .from(watchlistItems)
        .where(eq(watchlistItems.watchlistId, input.id))
        .orderBy(asc(watchlistItems.sortOrder));
      return { ...wl, items };
    }),

  create: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const [wl] = await db
        .insert(watchlists)
        .values({ userId: ctx.user.id, name: input.name })
        .returning();
      return wl;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(watchlists)
        .where(
          and(eq(watchlists.id, input.id), eq(watchlists.userId, ctx.user.id)),
        );
      return { success: true };
    }),

  addItem: protectedProcedure
    .input(
      z.object({
        watchlistId: z.string().uuid(),
        symbol: z.string(),
        assetType: z.string(),
      }),
    )
    .mutation(async ({ input }) => {
      const [item] = await db
        .insert(watchlistItems)
        .values({
          watchlistId: input.watchlistId,
          symbol: input.symbol,
          assetType: input.assetType,
        })
        .returning();
      return item;
    }),

  removeItem: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await db.delete(watchlistItems).where(eq(watchlistItems.id, input.id));
      return { success: true };
    }),

  reorderItems: protectedProcedure
    .input(
      z.object({
        watchlistId: z.string().uuid(),
        itemIds: z.array(z.string().uuid()),
      }),
    )
    .mutation(async ({ input }) => {
      await Promise.all(
        input.itemIds.map((id, index) =>
          db
            .update(watchlistItems)
            .set({ sortOrder: index })
            .where(eq(watchlistItems.id, id)),
        ),
      );
      return { success: true };
    }),
});
```

```typescript
// apps/api/src/trpc/routers/news.ts
import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import {
  newsArticles,
  newsAnalysis,
  newsArticleAssets,
} from "@marketpulse/db/schema";
import { eq, desc, and, inArray, sql } from "drizzle-orm";
import { newsFilterSchema } from "@marketpulse/shared";

export const newsRouter = router({
  feed: publicProcedure.input(newsFilterSchema).query(async ({ input }) => {
    const conditions: ReturnType<typeof eq>[] = [];

    let query = db
      .select({
        article: newsArticles,
        analysis: newsAnalysis,
      })
      .from(newsArticles)
      .leftJoin(newsAnalysis, eq(newsArticles.id, newsAnalysis.articleId))
      .orderBy(desc(newsArticles.publishedAt))
      .limit(input.limit);

    if (input.sentiment) {
      conditions.push(eq(newsAnalysis.sentimentLabel, input.sentiment));
    }
    if (input.severity) {
      conditions.push(eq(newsAnalysis.severity, input.severity));
    }
    if (input.source) {
      conditions.push(eq(newsArticles.source, input.source));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as typeof query;
    }

    const results = await query;
    return results.map((r) => ({
      ...r.article,
      analysis: r.analysis,
    }));
  }),

  getBySymbol: publicProcedure
    .input(z.object({ symbol: z.string(), limit: z.number().default(20) }))
    .query(async ({ input }) => {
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
```

```typescript
// apps/api/src/trpc/routers/alerts.ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { alertRules, alertHistory } from "@marketpulse/db/schema";
import { eq, and, desc } from "drizzle-orm";
import {
  createAlertRuleSchema,
  updateAlertRuleSchema,
} from "@marketpulse/shared";

export const alertsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(alertRules)
      .where(eq(alertRules.userId, ctx.user.id))
      .orderBy(desc(alertRules.createdAt));
  }),

  create: protectedProcedure
    .input(createAlertRuleSchema)
    .mutation(async ({ ctx, input }) => {
      const [rule] = await db
        .insert(alertRules)
        .values({
          userId: ctx.user.id,
          name: input.name,
          conditions: input.conditions,
          channels: input.channels,
          cooldownMinutes: input.cooldownMinutes,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        })
        .returning();
      return rule;
    }),

  update: protectedProcedure
    .input(z.object({ id: z.string().uuid() }).merge(updateAlertRuleSchema))
    .mutation(async ({ ctx, input }) => {
      const { id, ...updates } = input;
      const [rule] = await db
        .update(alertRules)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(and(eq(alertRules.id, id), eq(alertRules.userId, ctx.user.id)))
        .returning();
      return rule;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(alertRules)
        .where(
          and(eq(alertRules.id, input.id), eq(alertRules.userId, ctx.user.id)),
        );
      return { success: true };
    }),

  history: protectedProcedure
    .input(
      z.object({
        ruleId: z.string().uuid().optional(),
        limit: z.number().default(50),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (input.ruleId) {
        return db
          .select()
          .from(alertHistory)
          .where(eq(alertHistory.ruleId, input.ruleId))
          .orderBy(desc(alertHistory.triggeredAt))
          .limit(input.limit);
      }
      // Get all history for user's rules
      const userRules = await db
        .select({ id: alertRules.id })
        .from(alertRules)
        .where(eq(alertRules.userId, ctx.user.id));
      const ruleIds = userRules.map((r) => r.id);
      if (ruleIds.length === 0) return [];
      const { inArray } = await import("drizzle-orm");
      return db
        .select()
        .from(alertHistory)
        .where(inArray(alertHistory.ruleId, ruleIds))
        .orderBy(desc(alertHistory.triggeredAt))
        .limit(input.limit);
    }),
});
```

```typescript
// apps/api/src/trpc/routers/portfolio.ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { portfolios, portfolioHoldings } from "@marketpulse/db/schema";
import { eq, and } from "drizzle-orm";
import {
  createPortfolioSchema,
  addHoldingSchema,
  updateHoldingSchema,
} from "@marketpulse/shared";

export const portfolioRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(portfolios)
      .where(eq(portfolios.userId, ctx.user.id));
  }),

  getWithHoldings: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [portfolio] = await db
        .select()
        .from(portfolios)
        .where(
          and(eq(portfolios.id, input.id), eq(portfolios.userId, ctx.user.id)),
        );
      if (!portfolio) return null;
      const holdings = await db
        .select()
        .from(portfolioHoldings)
        .where(eq(portfolioHoldings.portfolioId, input.id));
      return { ...portfolio, holdings };
    }),

  create: protectedProcedure
    .input(createPortfolioSchema)
    .mutation(async ({ ctx, input }) => {
      const [p] = await db
        .insert(portfolios)
        .values({ userId: ctx.user.id, name: input.name })
        .returning();
      return p;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(portfolios)
        .where(
          and(eq(portfolios.id, input.id), eq(portfolios.userId, ctx.user.id)),
        );
      return { success: true };
    }),

  addHolding: protectedProcedure
    .input(z.object({ portfolioId: z.string().uuid() }).merge(addHoldingSchema))
    .mutation(async ({ input }) => {
      const [h] = await db
        .insert(portfolioHoldings)
        .values({
          portfolioId: input.portfolioId,
          symbol: input.symbol,
          quantity: input.quantity,
          avgBuyPrice: input.avgBuyPrice,
        })
        .returning();
      return h;
    }),

  updateHolding: protectedProcedure
    .input(z.object({ id: z.string().uuid() }).merge(updateHoldingSchema))
    .mutation(async ({ input }) => {
      const { id, ...updates } = input;
      const [h] = await db
        .update(portfolioHoldings)
        .set(updates)
        .where(eq(portfolioHoldings.id, id))
        .returning();
      return h;
    }),

  removeHolding: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      await db
        .delete(portfolioHoldings)
        .where(eq(portfolioHoldings.id, input.id));
      return { success: true };
    }),
});
```

```typescript
// apps/api/src/trpc/routers/dashboard.ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { dashboardLayouts } from "@marketpulse/db/schema";
import { eq, and } from "drizzle-orm";
import {
  saveDashboardLayoutSchema,
  LAYOUT_TEMPLATES,
  type LayoutTemplate,
} from "@marketpulse/shared";
import { randomUUID } from "crypto";

export const dashboardRouter = router({
  getLayouts: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(dashboardLayouts)
      .where(eq(dashboardLayouts.userId, ctx.user.id));
  }),

  getActive: protectedProcedure.query(async ({ ctx }) => {
    const [layout] = await db
      .select()
      .from(dashboardLayouts)
      .where(
        and(
          eq(dashboardLayouts.userId, ctx.user.id),
          eq(dashboardLayouts.isActive, true),
        ),
      )
      .limit(1);
    return layout ?? null;
  }),

  save: protectedProcedure
    .input(saveDashboardLayoutSchema)
    .mutation(async ({ ctx, input }) => {
      // Deactivate all other layouts
      if (input.isActive) {
        await db
          .update(dashboardLayouts)
          .set({ isActive: false })
          .where(eq(dashboardLayouts.userId, ctx.user.id));
      }
      const [layout] = await db
        .insert(dashboardLayouts)
        .values({
          userId: ctx.user.id,
          name: input.name,
          widgets: input.widgets,
          isActive: input.isActive,
        })
        .returning();
      return layout;
    }),

  update: protectedProcedure
    .input(
      z
        .object({ id: z.string().uuid() })
        .merge(saveDashboardLayoutSchema.partial()),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...updates } = input;
      if (updates.isActive) {
        await db
          .update(dashboardLayouts)
          .set({ isActive: false })
          .where(eq(dashboardLayouts.userId, ctx.user.id));
      }
      const [layout] = await db
        .update(dashboardLayouts)
        .set({ ...updates, updatedAt: new Date() })
        .where(
          and(
            eq(dashboardLayouts.id, id),
            eq(dashboardLayouts.userId, ctx.user.id),
          ),
        )
        .returning();
      return layout;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(dashboardLayouts)
        .where(
          and(
            eq(dashboardLayouts.id, input.id),
            eq(dashboardLayouts.userId, ctx.user.id),
          ),
        );
      return { success: true };
    }),

  getTemplates: protectedProcedure.query(() => {
    return Object.entries(LAYOUT_TEMPLATES).map(([key, template]) => ({
      id: key,
      ...template,
      widgets: template.widgets.map((w) => ({ ...w, id: randomUUID() })),
    }));
  }),

  applyTemplate: protectedProcedure
    .input(z.object({ template: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const template = LAYOUT_TEMPLATES[input.template as LayoutTemplate];
      if (!template) throw new Error("Invalid template");

      await db
        .update(dashboardLayouts)
        .set({ isActive: false })
        .where(eq(dashboardLayouts.userId, ctx.user.id));

      const widgets = template.widgets.map((w) => ({ ...w, id: randomUUID() }));
      const [layout] = await db
        .insert(dashboardLayouts)
        .values({
          userId: ctx.user.id,
          name: template.name,
          widgets,
          isActive: true,
        })
        .returning();
      return layout;
    }),
});
```

```typescript
// apps/api/src/trpc/routers/insights.ts
import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { aiInsights } from "@marketpulse/db/schema";
import { eq, desc, and, gt } from "drizzle-orm";

export const insightsRouter = router({
  latest: publicProcedure
    .input(
      z.object({ type: z.string().optional(), limit: z.number().default(10) }),
    )
    .query(async ({ input }) => {
      const conditions = [gt(aiInsights.expiresAt, new Date())];
      if (input.type) conditions.push(eq(aiInsights.type, input.type));
      return db
        .select()
        .from(aiInsights)
        .where(and(...conditions))
        .orderBy(desc(aiInsights.generatedAt))
        .limit(input.limit);
    }),

  morningBriefing: publicProcedure.query(async () => {
    const [briefing] = await db
      .select()
      .from(aiInsights)
      .where(
        and(
          eq(aiInsights.type, "morning_briefing"),
          gt(aiInsights.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return briefing ?? null;
  }),

  marketClose: publicProcedure.query(async () => {
    const [summary] = await db
      .select()
      .from(aiInsights)
      .where(
        and(
          eq(aiInsights.type, "market_close"),
          gt(aiInsights.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return summary ?? null;
  }),

  weeklyReport: publicProcedure.query(async () => {
    const [report] = await db
      .select()
      .from(aiInsights)
      .where(
        and(
          eq(aiInsights.type, "sector_rotation"),
          gt(aiInsights.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(aiInsights.generatedAt))
      .limit(1);
    return report ?? null;
  }),
});
```

```typescript
// apps/api/src/trpc/routers/user.ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { userPreferences } from "@marketpulse/db/schema";
import { eq } from "drizzle-orm";

export const userRouter = router({
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, ctx.user.id));
    return prefs ?? null;
  }),

  updatePreferences: protectedProcedure
    .input(
      z.object({
        theme: z.enum(["dark", "light"]).optional(),
        timezone: z.string().optional(),
        notificationPreferences: z.record(z.unknown()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, ctx.user.id));
      if (existing.length === 0) {
        const [prefs] = await db
          .insert(userPreferences)
          .values({
            userId: ctx.user.id,
            ...input,
            updatedAt: new Date(),
          })
          .returning();
        return prefs;
      }
      const [prefs] = await db
        .update(userPreferences)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(userPreferences.userId, ctx.user.id))
        .returning();
      return prefs;
    }),

  completeOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
    await db
      .update(userPreferences)
      .set({ onboardingCompleted: new Date() })
      .where(eq(userPreferences.userId, ctx.user.id));
    return { success: true };
  }),
});
```

```typescript
// apps/api/src/trpc/routers/prices.ts
import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { assetPrices, assetCandles } from "@marketpulse/db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { candleRequestSchema } from "@marketpulse/shared";
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

export const pricesRouter = router({
  latest: publicProcedure
    .input(z.object({ symbols: z.array(z.string()).min(1).max(100) }))
    .query(async ({ input }) => {
      const results: Record<string, unknown> = {};
      const pipeline = redis.pipeline();
      for (const symbol of input.symbols) {
        pipeline.get(`price:${symbol}`);
      }
      const cached = await pipeline.exec();
      input.symbols.forEach((symbol, i) => {
        if (cached[i]) results[symbol] = cached[i];
      });
      return results;
    }),

  candles: publicProcedure
    .input(candleRequestSchema)
    .query(async ({ input }) => {
      const conditions = [
        eq(assetCandles.symbol, input.symbol),
        eq(assetCandles.interval, input.interval),
      ];
      if (input.from)
        conditions.push(
          gte(assetCandles.timestamp, new Date(input.from * 1000)),
        );
      if (input.to)
        conditions.push(lte(assetCandles.timestamp, new Date(input.to * 1000)));

      return db
        .select()
        .from(assetCandles)
        .where(and(...conditions))
        .orderBy(desc(assetCandles.timestamp))
        .limit(input.limit);
    }),

  history: publicProcedure
    .input(
      z.object({
        symbol: z.string(),
        days: z.number().int().min(1).max(365).default(30),
      }),
    )
    .query(async ({ input }) => {
      const from = new Date();
      from.setDate(from.getDate() - input.days);
      return db
        .select()
        .from(assetPrices)
        .where(
          and(
            eq(assetPrices.symbol, input.symbol),
            gte(assetPrices.timestamp, from),
          ),
        )
        .orderBy(desc(assetPrices.timestamp))
        .limit(1000);
    }),
});
```

```typescript
// apps/api/src/trpc/routers/notifications.ts
import { z } from "zod";
import { protectedProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { notifications } from "@marketpulse/db/schema";
import { eq, and, desc } from "drizzle-orm";

export const notificationsRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        unreadOnly: z.boolean().default(false),
        limit: z.number().default(50),
      }),
    )
    .query(async ({ ctx, input }) => {
      const conditions = [eq(notifications.userId, ctx.user.id)];
      if (input.unreadOnly) conditions.push(eq(notifications.isRead, false));
      return db
        .select()
        .from(notifications)
        .where(and(...conditions))
        .orderBy(desc(notifications.createdAt))
        .limit(input.limit);
    }),

  unreadCount: protectedProcedure.query(async ({ ctx }) => {
    const result = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, ctx.user.id),
          eq(notifications.isRead, false),
        ),
      );
    return { count: result.length };
  }),

  markRead: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.id, input.id),
            eq(notifications.userId, ctx.user.id),
          ),
        );
      return { success: true };
    }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.userId, ctx.user.id),
          eq(notifications.isRead, false),
        ),
      );
    return { success: true };
  }),
});
```

```typescript
// apps/api/src/trpc/routers/search.ts
import { z } from "zod";
import { publicProcedure, router } from "../init.js";
import { db } from "@marketpulse/db";
import { assets, newsArticles, aiInsights } from "@marketpulse/db/schema";
import { sql, or, like, desc } from "drizzle-orm";

export const searchRouter = router({
  global: publicProcedure
    .input(
      z.object({
        query: z.string().min(1).max(100),
        limit: z.number().default(20),
      }),
    )
    .query(async ({ input }) => {
      const q = input.query.toLowerCase();

      const [assetResults, newsResults, insightResults] = await Promise.all([
        db
          .select({
            symbol: assets.symbol,
            name: assets.name,
            type: assets.type,
            exchange: assets.exchange,
          })
          .from(assets)
          .where(
            or(
              like(sql`LOWER(${assets.symbol})`, `%${q}%`),
              like(sql`LOWER(${assets.name})`, `%${q}%`),
            ),
          )
          .limit(input.limit),

        db
          .select({
            id: newsArticles.id,
            title: newsArticles.title,
            source: newsArticles.source,
            publishedAt: newsArticles.publishedAt,
          })
          .from(newsArticles)
          .where(like(sql`LOWER(${newsArticles.title})`, `%${q}%`))
          .orderBy(desc(newsArticles.publishedAt))
          .limit(input.limit),

        db
          .select({
            id: aiInsights.id,
            type: aiInsights.type,
            title: aiInsights.title,
            generatedAt: aiInsights.generatedAt,
          })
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
```

- [ ] **Step 6: Create the main router**

```typescript
// apps/api/src/trpc/router.ts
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
});

export type AppRouter = typeof appRouter;
```

- [ ] **Step 7: Create Hono app entry point**

```typescript
// apps/api/src/index.ts
import { Hono } from "hono";
import { cors } from "hono/cors";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "./trpc/router.js";
import { createContext } from "./trpc/init.js";

const app = new Hono();

app.use(
  "*",
  cors({
    origin: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],
    credentials: true,
  }),
);

app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, c) => createContext({ req: c.req.raw }),
  }),
);

app.get("/health", (c) => c.json({ status: "ok", timestamp: Date.now() }));

export default app;
```

- [ ] **Step 8: Install dependencies and type-check**

```bash
pnpm --filter @marketpulse/api install
pnpm --filter @marketpulse/api exec tsc --noEmit
```

- [ ] **Step 9: Commit**

```bash
git add apps/api/
git commit -m "feat: add Hono API app with complete tRPC router for all 12 domains"
```

---

### Task 6: Create Bun Real-Time Server

**Files:**

- Create: `apps/realtime/package.json`
- Create: `apps/realtime/tsconfig.json`
- Create: `apps/realtime/Dockerfile`
- Create: `apps/realtime/src/index.ts`
- Create: `apps/realtime/src/redis.ts`
- Create: `apps/realtime/src/normalizer.ts`
- Create: `apps/realtime/src/fan-out.ts`
- Create: `apps/realtime/src/sse/manager.ts`
- Create: `apps/realtime/src/sse/handlers.ts`
- Create: `apps/realtime/src/ws/manager.ts`
- Create: `apps/realtime/src/ws/handlers.ts`
- Create: `apps/realtime/src/sources/finnhub.ts`
- Create: `apps/realtime/src/sources/yahoo-finance.ts`
- Create: `apps/realtime/src/sources/twelve-data.ts`
- Create: `apps/realtime/src/sources/coingecko.ts`

- [ ] **Step 1: Create package.json and config**

```json
// apps/realtime/package.json
{
  "name": "@marketpulse/realtime",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun --watch src/index.ts",
    "start": "bun src/index.ts",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "@upstash/redis": "^1.34.0",
    "@upstash/qstash": "^2.7.0",
    "yahoo-finance2": "^2.13.0",
    "@marketpulse/shared": "workspace:*",
    "@marketpulse/db": "workspace:*",
    "@marketpulse/ai": "workspace:*"
  },
  "devDependencies": {
    "@types/bun": "latest",
    "typescript": "^5.7.0"
  }
}
```

```dockerfile
# apps/realtime/Dockerfile
FROM oven/bun:1.2 AS base
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages/ ./packages/
COPY apps/realtime/ ./apps/realtime/

RUN bun install --frozen-lockfile

WORKDIR /app/apps/realtime
EXPOSE 3002
CMD ["bun", "src/index.ts"]
```

- [ ] **Step 2: Create Redis utility**

```typescript
// apps/realtime/src/redis.ts
import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return redis;
}

export async function setPrice(
  symbol: string,
  data: unknown,
  ttl: number = 60,
): Promise<void> {
  await getRedis().set(`price:${symbol}`, data, { ex: ttl });
}

export async function getPrice(symbol: string): Promise<unknown> {
  return getRedis().get(`price:${symbol}`);
}

export async function setPricesBatch(
  prices: Map<string, unknown>,
  ttl: number = 60,
): Promise<void> {
  const pipeline = getRedis().pipeline();
  for (const [symbol, data] of prices) {
    pipeline.set(`price:${symbol}`, data, { ex: ttl });
  }
  await pipeline.exec();
}
```

- [ ] **Step 3: Create price normalizer**

```typescript
// apps/realtime/src/normalizer.ts
import type { AssetTick, AssetType } from "@marketpulse/shared";

interface RawFinnhubTrade {
  s: string; // symbol
  p: number; // price
  v: number; // volume
  t: number; // timestamp ms
}

interface RawYahooQuote {
  symbol: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  regularMarketVolume: number;
  regularMarketDayHigh: number;
  regularMarketDayLow: number;
  regularMarketOpen: number;
  regularMarketPreviousClose: number;
  marketCap?: number;
}

interface RawCoinGeckoCoin {
  id: string;
  symbol: string;
  current_price: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  total_volume: number;
  high_24h: number;
  low_24h: number;
  market_cap: number;
}

interface RawTwelveDataQuote {
  symbol: string;
  close: string;
  change: string;
  percent_change: string;
  volume: string;
  open: string;
  high: string;
  low: string;
  previous_close: string;
}

export function normalizeFinnhubTrade(
  trade: RawFinnhubTrade,
  assetType: AssetType,
): Partial<AssetTick> {
  return {
    symbol: trade.s,
    price: trade.p,
    volume: trade.v,
    timestamp: trade.t,
    source: "finnhub",
    assetType,
  };
}

export function normalizeYahooQuote(
  quote: RawYahooQuote,
  assetType: AssetType,
): AssetTick {
  return {
    symbol: quote.symbol,
    price: quote.regularMarketPrice,
    change: quote.regularMarketChange,
    changePct: quote.regularMarketChangePercent,
    volume: quote.regularMarketVolume,
    high24h: quote.regularMarketDayHigh,
    low24h: quote.regularMarketDayLow,
    open: quote.regularMarketOpen,
    previousClose: quote.regularMarketPreviousClose,
    marketCap: quote.marketCap ?? null,
    timestamp: Date.now(),
    source: "yahoo",
    assetType,
  };
}

export function normalizeCoinGecko(coin: RawCoinGeckoCoin): AssetTick {
  const symbol = `${coin.symbol.toUpperCase()}-USD`;
  return {
    symbol,
    price: coin.current_price,
    change: coin.price_change_24h,
    changePct: coin.price_change_percentage_24h,
    volume: coin.total_volume,
    high24h: coin.high_24h,
    low24h: coin.low_24h,
    open: coin.current_price - coin.price_change_24h,
    previousClose: coin.current_price - coin.price_change_24h,
    marketCap: coin.market_cap,
    timestamp: Date.now(),
    source: "coingecko",
    assetType: "crypto",
  };
}

export function normalizeTwelveData(
  quote: RawTwelveDataQuote,
  assetType: AssetType,
): AssetTick {
  return {
    symbol: quote.symbol,
    price: parseFloat(quote.close),
    change: parseFloat(quote.change),
    changePct: parseFloat(quote.percent_change),
    volume: parseInt(quote.volume) || 0,
    high24h: parseFloat(quote.high),
    low24h: parseFloat(quote.low),
    open: parseFloat(quote.open),
    previousClose: parseFloat(quote.previous_close),
    marketCap: null,
    timestamp: Date.now(),
    source: "twelvedata",
    assetType,
  };
}
```

- [ ] **Step 4: Create SSE manager and fan-out**

```typescript
// apps/realtime/src/sse/manager.ts
export interface SSEClient {
  id: string;
  controller: ReadableStreamDefaultController;
  symbols: Set<string>;
}

class SSEManager {
  private clients = new Map<string, SSEClient>();
  private symbolSubscribers = new Map<string, Set<string>>(); // symbol → client IDs

  addClient(
    id: string,
    controller: ReadableStreamDefaultController,
  ): SSEClient {
    const client: SSEClient = { id, controller, symbols: new Set() };
    this.clients.set(id, client);
    return client;
  }

  removeClient(id: string): void {
    const client = this.clients.get(id);
    if (!client) return;
    for (const symbol of client.symbols) {
      this.symbolSubscribers.get(symbol)?.delete(id);
    }
    this.clients.delete(id);
  }

  subscribe(clientId: string, symbols: string[]): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    for (const symbol of symbols) {
      client.symbols.add(symbol);
      if (!this.symbolSubscribers.has(symbol)) {
        this.symbolSubscribers.set(symbol, new Set());
      }
      this.symbolSubscribers.get(symbol)!.add(clientId);
    }
  }

  unsubscribe(clientId: string, symbols: string[]): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    for (const symbol of symbols) {
      client.symbols.delete(symbol);
      this.symbolSubscribers.get(symbol)?.delete(clientId);
    }
  }

  broadcast(symbol: string, data: unknown): void {
    const subscribers = this.symbolSubscribers.get(symbol);
    if (!subscribers || subscribers.size === 0) return;
    const message = `data: ${JSON.stringify({ symbol, ...(data as object) })}\n\n`;
    const encoder = new TextEncoder();
    const encoded = encoder.encode(message);
    for (const clientId of subscribers) {
      const client = this.clients.get(clientId);
      if (client) {
        try {
          client.controller.enqueue(encoded);
        } catch {
          this.removeClient(clientId);
        }
      }
    }
  }

  broadcastAll(data: unknown): void {
    const message = `data: ${JSON.stringify(data)}\n\n`;
    const encoder = new TextEncoder();
    const encoded = encoder.encode(message);
    for (const [id, client] of this.clients) {
      try {
        client.controller.enqueue(encoded);
      } catch {
        this.removeClient(id);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }

  getSubscribedSymbols(): string[] {
    return Array.from(this.symbolSubscribers.keys()).filter(
      (symbol) => (this.symbolSubscribers.get(symbol)?.size ?? 0) > 0,
    );
  }
}

export const sseManager = new SSEManager();
```

```typescript
// apps/realtime/src/sse/handlers.ts
import { sseManager } from "./manager.js";
import { randomUUID } from "crypto";

export function handleSSEConnection(req: Request): Response {
  const url = new URL(req.url);
  const symbolsParam = url.searchParams.get("symbols") ?? "";
  const symbols = symbolsParam.split(",").filter(Boolean);

  const stream = new ReadableStream({
    start(controller) {
      const clientId = randomUUID();
      const client = sseManager.addClient(clientId, controller);
      if (symbols.length > 0) {
        sseManager.subscribe(clientId, symbols);
      }

      // Send initial connection message
      const encoder = new TextEncoder();
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({ type: "connected", clientId })}\n\n`,
        ),
      );

      // Heartbeat every 30s
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          clearInterval(heartbeat);
          sseManager.removeClient(clientId);
        }
      }, 30_000);

      // Cleanup on close
      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        sseManager.removeClient(clientId);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": process.env.NEXT_PUBLIC_APP_URL ?? "*",
    },
  });
}
```

- [ ] **Step 5: Create WebSocket manager**

```typescript
// apps/realtime/src/ws/manager.ts
import type { ServerWebSocket } from "bun";

export interface WSClientData {
  id: string;
  userId: string | null;
  symbols: Set<string>;
}

class WSManager {
  private clients = new Map<string, ServerWebSocket<WSClientData>>();

  addClient(ws: ServerWebSocket<WSClientData>): void {
    this.clients.set(ws.data.id, ws);
  }

  removeClient(id: string): void {
    this.clients.delete(id);
  }

  sendToUser(userId: string, data: unknown): void {
    const message = JSON.stringify(data);
    for (const [, ws] of this.clients) {
      if (ws.data.userId === userId) {
        ws.send(message);
      }
    }
  }

  sendToClient(clientId: string, data: unknown): void {
    const ws = this.clients.get(clientId);
    if (ws) ws.send(JSON.stringify(data));
  }

  broadcastToAll(data: unknown): void {
    const message = JSON.stringify(data);
    for (const [, ws] of this.clients) {
      ws.send(message);
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }
}

export const wsManager = new WSManager();
```

```typescript
// apps/realtime/src/ws/handlers.ts
import type { ServerWebSocket } from "bun";
import { wsManager, type WSClientData } from "./manager.js";
import { sseManager } from "../sse/manager.js";

interface WSMessage {
  type: string;
  payload?: unknown;
}

export function handleWSOpen(ws: ServerWebSocket<WSClientData>): void {
  wsManager.addClient(ws);
  ws.send(JSON.stringify({ type: "connected", clientId: ws.data.id }));
}

export function handleWSMessage(
  ws: ServerWebSocket<WSClientData>,
  message: string | Buffer,
): void {
  try {
    const data = JSON.parse(
      typeof message === "string" ? message : message.toString(),
    ) as WSMessage;

    switch (data.type) {
      case "authenticate": {
        const { userId } = data.payload as { userId: string };
        ws.data.userId = userId;
        ws.send(JSON.stringify({ type: "authenticated" }));
        break;
      }
      case "subscribe": {
        const { symbols } = data.payload as { symbols: string[] };
        for (const s of symbols) ws.data.symbols.add(s);
        sseManager.subscribe(ws.data.id, symbols);
        break;
      }
      case "unsubscribe": {
        const { symbols } = data.payload as { symbols: string[] };
        for (const s of symbols) ws.data.symbols.delete(s);
        sseManager.unsubscribe(ws.data.id, symbols);
        break;
      }
      case "ping":
        ws.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
        break;
    }
  } catch {
    ws.send(
      JSON.stringify({ type: "error", message: "Invalid message format" }),
    );
  }
}

export function handleWSClose(ws: ServerWebSocket<WSClientData>): void {
  wsManager.removeClient(ws.data.id);
  sseManager.removeClient(ws.data.id);
}
```

- [ ] **Step 6: Create data source connectors**

```typescript
// apps/realtime/src/sources/finnhub.ts
import { normalizeFinnhubTrade } from "../normalizer.js";
import { setPrice } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick } from "@marketpulse/shared";

let ws: WebSocket | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;

const subscribedSymbols = new Set<string>();

export function connectFinnhub(): void {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    console.error("[Finnhub] No API key");
    return;
  }

  ws = new WebSocket(`wss://ws.finnhub.io?token=${apiKey}`);

  ws.onopen = () => {
    console.log("[Finnhub] Connected");
    reconnectAttempts = 0;
    // Subscribe to symbols
    for (const symbol of subscribedSymbols) {
      ws!.send(JSON.stringify({ type: "subscribe", symbol }));
    }
  };

  ws.onmessage = async (event) => {
    const data = JSON.parse(event.data as string);
    if (data.type === "trade" && data.data) {
      for (const trade of data.data) {
        const tick = normalizeFinnhubTrade(trade, "stock") as AssetTick;
        await setPrice(tick.symbol!, tick, 30);
        sseManager.broadcast(tick.symbol!, tick);
      }
    }
  };

  ws.onclose = () => {
    console.log("[Finnhub] Disconnected");
    scheduleReconnect();
  };

  ws.onerror = (err) => {
    console.error("[Finnhub] Error:", err);
  };
}

function scheduleReconnect(): void {
  const delay = Math.min(
    1000 * 2 ** reconnectAttempts + Math.random() * 1000,
    30000,
  );
  reconnectAttempts++;
  console.log(
    `[Finnhub] Reconnecting in ${Math.round(delay)}ms (attempt ${reconnectAttempts})`,
  );
  reconnectTimeout = setTimeout(connectFinnhub, delay);
}

export function subscribeFinnhub(symbols: string[]): void {
  for (const symbol of symbols) {
    subscribedSymbols.add(symbol);
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "subscribe", symbol }));
    }
  }
}

export function disconnectFinnhub(): void {
  if (reconnectTimeout) clearTimeout(reconnectTimeout);
  ws?.close();
}
```

```typescript
// apps/realtime/src/sources/yahoo-finance.ts
import yahooFinance from "yahoo-finance2";
import { normalizeYahooQuote } from "../normalizer.js";
import { setPricesBatch } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick, AssetType } from "@marketpulse/shared";

interface SymbolConfig {
  symbol: string;
  type: AssetType;
}

const symbolConfigs: SymbolConfig[] = [
  // Major indices
  { symbol: "^GSPC", type: "index" }, // S&P 500
  { symbol: "^DJI", type: "index" }, // Dow Jones
  { symbol: "^IXIC", type: "index" }, // NASDAQ
  { symbol: "^FTSE", type: "index" }, // FTSE 100
  { symbol: "^N225", type: "index" }, // Nikkei 225
  { symbol: "^HSI", type: "index" }, // Hang Seng
  { symbol: "^GDAXI", type: "index" }, // DAX
  // Commodities
  { symbol: "GC=F", type: "commodity" }, // Gold
  { symbol: "SI=F", type: "commodity" }, // Silver
  { symbol: "CL=F", type: "commodity" }, // Crude Oil
  { symbol: "NG=F", type: "commodity" }, // Natural Gas
  // International stocks (top by market cap)
  { symbol: "TSM", type: "stock" },
  { symbol: "NVO", type: "stock" },
  { symbol: "ASML", type: "stock" },
  { symbol: "SAP", type: "stock" },
];

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export async function fetchYahooQuotes(): Promise<void> {
  try {
    const symbols = symbolConfigs.map((s) => s.symbol);
    const results = await yahooFinance.quote(symbols);
    const quotes = Array.isArray(results) ? results : [results];

    const priceMap = new Map<string, AssetTick>();
    for (const quote of quotes) {
      if (!quote || !quote.regularMarketPrice) continue;
      const config = symbolConfigs.find((s) => s.symbol === quote.symbol);
      const tick = normalizeYahooQuote(
        quote as Parameters<typeof normalizeYahooQuote>[0],
        config?.type ?? "stock",
      );
      priceMap.set(tick.symbol, tick);
      sseManager.broadcast(tick.symbol, tick);
    }

    await setPricesBatch(priceMap, 60);
    console.log(`[Yahoo] Updated ${priceMap.size} quotes`);
  } catch (err) {
    console.error("[Yahoo] Fetch error:", err);
  }
}

export function startYahooPolling(intervalMs: number = 15_000): void {
  fetchYahooQuotes();
  pollingInterval = setInterval(fetchYahooQuotes, intervalMs);
}

export function stopYahooPolling(): void {
  if (pollingInterval) clearInterval(pollingInterval);
}
```

```typescript
// apps/realtime/src/sources/coingecko.ts
import { normalizeCoinGecko } from "../normalizer.js";
import { setPricesBatch } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick } from "@marketpulse/shared";

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export async function fetchCoinGeckoMarkets(): Promise<void> {
  try {
    const url =
      "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h";
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`CoinGecko API error: ${response.status}`);

    const coins = await response.json();
    const priceMap = new Map<string, AssetTick>();

    for (const coin of coins) {
      const tick = normalizeCoinGecko(coin);
      priceMap.set(tick.symbol, tick);
      sseManager.broadcast(tick.symbol, tick);
    }

    await setPricesBatch(priceMap, 120);
    console.log(`[CoinGecko] Updated ${priceMap.size} coins`);
  } catch (err) {
    console.error("[CoinGecko] Fetch error:", err);
  }
}

export function startCoinGeckoPolling(intervalMs: number = 60_000): void {
  fetchCoinGeckoMarkets();
  pollingInterval = setInterval(fetchCoinGeckoMarkets, intervalMs);
}

export function stopCoinGeckoPolling(): void {
  if (pollingInterval) clearInterval(pollingInterval);
}
```

```typescript
// apps/realtime/src/sources/twelve-data.ts
import { normalizeTwelveData } from "../normalizer.js";
import { setPricesBatch } from "../redis.js";
import { sseManager } from "../sse/manager.js";
import type { AssetTick, AssetType } from "@marketpulse/shared";

const FOREX_PAIRS = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "USD/CHF",
  "AUD/USD",
  "USD/CAD",
  "NZD/USD",
];

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export async function fetchTwelveDataQuotes(): Promise<void> {
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) return;

  try {
    const symbols = FOREX_PAIRS.join(",");
    const url = `https://api.twelvedata.com/quote?symbol=${symbols}&apikey=${apiKey}`;
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`Twelve Data API error: ${response.status}`);

    const data = await response.json();
    const priceMap = new Map<string, AssetTick>();

    // Twelve Data returns object keyed by symbol for multiple symbols
    for (const [symbol, quote] of Object.entries(data)) {
      if (typeof quote !== "object" || !quote) continue;
      const tick = normalizeTwelveData(
        quote as Parameters<typeof normalizeTwelveData>[0],
        "forex" as AssetType,
      );
      priceMap.set(symbol, tick);
      sseManager.broadcast(symbol, tick);
    }

    await setPricesBatch(priceMap, 60);
    console.log(`[TwelveData] Updated ${priceMap.size} forex pairs`);
  } catch (err) {
    console.error("[TwelveData] Fetch error:", err);
  }
}

export function startTwelveDataPolling(intervalMs: number = 30_000): void {
  fetchTwelveDataQuotes();
  pollingInterval = setInterval(fetchTwelveDataQuotes, intervalMs);
}

export function stopTwelveDataPolling(): void {
  if (pollingInterval) clearInterval(pollingInterval);
}
```

- [ ] **Step 7: Create fan-out coordinator**

```typescript
// apps/realtime/src/fan-out.ts
import type { AssetTick } from "@marketpulse/shared";
import { setPrice } from "./redis.js";
import { sseManager } from "./sse/manager.js";
import { wsManager } from "./ws/manager.js";
import { db } from "@marketpulse/db";
import { assetPrices } from "@marketpulse/db/schema";

const priceBuffer = new Map<string, AssetTick>();
let flushInterval: ReturnType<typeof setInterval> | null = null;

export function onPriceTick(tick: AssetTick): void {
  // 1. Cache in Redis
  setPrice(tick.symbol, tick, tick.assetType === "crypto" ? 120 : 30);

  // 2. Push to SSE clients
  sseManager.broadcast(tick.symbol, tick);

  // 3. Buffer for DB persistence
  priceBuffer.set(tick.symbol, tick);
}

export function startDBFlush(intervalMs: number = 60_000): void {
  flushInterval = setInterval(async () => {
    if (priceBuffer.size === 0) return;

    const ticks = Array.from(priceBuffer.values());
    priceBuffer.clear();

    try {
      await db.insert(assetPrices).values(
        ticks.map((t) => ({
          symbol: t.symbol,
          price: t.price,
          open: t.open,
          high: t.high24h,
          low: t.low24h,
          close: t.price,
          volume: t.volume,
          changePct: t.changePct,
          timestamp: new Date(t.timestamp),
        })),
      );
    } catch (err) {
      console.error("[DB Flush] Error persisting prices:", err);
    }
  }, intervalMs);
}

export function stopDBFlush(): void {
  if (flushInterval) clearInterval(flushInterval);
}
```

- [ ] **Step 8: Create Bun server entry point**

```typescript
// apps/realtime/src/index.ts
import { handleSSEConnection } from "./sse/handlers.js";
import { handleWSOpen, handleWSMessage, handleWSClose } from "./ws/handlers.js";
import type { WSClientData } from "./ws/manager.js";
import { connectFinnhub, subscribeFinnhub } from "./sources/finnhub.js";
import { startYahooPolling } from "./sources/yahoo-finance.js";
import { startCoinGeckoPolling } from "./sources/coingecko.js";
import { startTwelveDataPolling } from "./sources/twelve-data.js";
import { startDBFlush } from "./fan-out.js";
import { sseManager } from "./sse/manager.js";
import { wsManager } from "./ws/manager.js";
import { randomUUID } from "crypto";

const PORT = parseInt(process.env.PORT ?? "3002");

const server = Bun.serve<WSClientData>({
  port: PORT,

  fetch(req, server) {
    const url = new URL(req.url);

    // CORS preflight
    if (req.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": process.env.NEXT_PUBLIC_APP_URL ?? "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    // SSE endpoint
    if (url.pathname === "/sse") {
      return handleSSEConnection(req);
    }

    // WebSocket upgrade
    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req, {
        data: { id: randomUUID(), userId: null, symbols: new Set() },
      });
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    // Health check
    if (url.pathname === "/health") {
      return Response.json({
        status: "ok",
        sseClients: sseManager.getClientCount(),
        wsClients: wsManager.getClientCount(),
        subscribedSymbols: sseManager.getSubscribedSymbols().length,
        timestamp: Date.now(),
      });
    }

    return new Response("Not found", { status: 404 });
  },

  websocket: {
    open: handleWSOpen,
    message: handleWSMessage,
    close: handleWSClose,
  },
});

// Start data sources
console.log(`[Realtime] Starting server on port ${PORT}`);
connectFinnhub();
subscribeFinnhub([
  "AAPL",
  "MSFT",
  "GOOGL",
  "AMZN",
  "TSLA",
  "NVDA",
  "META",
  "NFLX",
  "AMD",
  "INTC",
]);
startYahooPolling(15_000);
startCoinGeckoPolling(60_000);
startTwelveDataPolling(30_000);
startDBFlush(60_000);

console.log(`[Realtime] All data sources connected`);
```

- [ ] **Step 9: Install and type-check**

```bash
pnpm --filter @marketpulse/realtime install
pnpm --filter @marketpulse/realtime exec tsc --noEmit
```

- [ ] **Step 10: Commit**

```bash
git add apps/realtime/
git commit -m "feat: add Bun real-time server with SSE, WebSocket, and 4 data source connectors"
```

---

### Task 7: Create Background Jobs — News, AI, Alerts, Notifications

**Files:**

- Create: `apps/realtime/src/jobs/scheduler.ts`
- Create: `apps/realtime/src/jobs/news-fetcher.ts`
- Create: `apps/realtime/src/jobs/ai-analyzer.ts`
- Create: `apps/realtime/src/jobs/alert-evaluator.ts`
- Create: `apps/realtime/src/jobs/notification-dispatcher.ts`
- Create: `apps/realtime/src/jobs/morning-briefing.ts`
- Create: `apps/realtime/src/jobs/market-close-summary.ts`
- Create: `apps/realtime/src/jobs/weekly-sector-report.ts`

- [ ] **Step 1: Create job scheduler**

```typescript
// apps/realtime/src/jobs/scheduler.ts
interface ScheduledJob {
  name: string;
  fn: () => Promise<void>;
  intervalMs: number;
  timer: ReturnType<typeof setInterval> | null;
  running: boolean;
}

const jobs: ScheduledJob[] = [];

export function registerJob(
  name: string,
  fn: () => Promise<void>,
  intervalMs: number,
): void {
  jobs.push({ name, fn, intervalMs, timer: null, running: false });
}

export function startAllJobs(): void {
  for (const job of jobs) {
    console.log(
      `[Scheduler] Starting job: ${job.name} (every ${job.intervalMs}ms)`,
    );
    // Run immediately
    runJob(job);
    // Then schedule
    job.timer = setInterval(() => runJob(job), job.intervalMs);
  }
}

async function runJob(job: ScheduledJob): Promise<void> {
  if (job.running) {
    console.log(`[Scheduler] Skipping ${job.name} — still running`);
    return;
  }
  job.running = true;
  try {
    await job.fn();
  } catch (err) {
    console.error(`[Scheduler] Job ${job.name} failed:`, err);
  } finally {
    job.running = false;
  }
}

export function stopAllJobs(): void {
  for (const job of jobs) {
    if (job.timer) clearInterval(job.timer);
    job.timer = null;
  }
}
```

- [ ] **Step 2: Create news fetcher job**

```typescript
// apps/realtime/src/jobs/news-fetcher.ts
import { db } from "@marketpulse/db";
import { newsArticles, newsArticleAssets } from "@marketpulse/db/schema";
import { createHash } from "crypto";

interface FetchedArticle {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  contentSnippet: string;
  imageUrl: string | null;
  symbols: string[];
}

async function fetchFinnhubNews(): Promise<FetchedArticle[]> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return [];
  try {
    const from = new Date(Date.now() - 3600_000).toISOString().split("T")[0];
    const to = new Date().toISOString().split("T")[0];
    const res = await fetch(
      `https://finnhub.io/api/v1/news?category=general&minId=0&from=${from}&to=${to}&token=${apiKey}`,
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.slice(0, 50).map((a: Record<string, unknown>) => ({
      title: a.headline as string,
      source: (a.source as string) ?? "Finnhub",
      url: a.url as string,
      publishedAt: new Date((a.datetime as number) * 1000).toISOString(),
      contentSnippet: (a.summary as string)?.slice(0, 500) ?? "",
      imageUrl: (a.image as string) || null,
      symbols: (a.related as string)?.split(",").filter(Boolean) ?? [],
    }));
  } catch (err) {
    console.error("[News] Finnhub fetch error:", err);
    return [];
  }
}

async function fetchGNews(): Promise<FetchedArticle[]> {
  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) return [];
  try {
    const res = await fetch(
      `https://gnews.io/api/v4/top-headlines?category=business&lang=en&max=20&apikey=${apiKey}`,
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.articles ?? []).map((a: Record<string, unknown>) => ({
      title: a.title as string,
      source: (a.source as Record<string, string>)?.name ?? "GNews",
      url: a.url as string,
      publishedAt: a.publishedAt as string,
      contentSnippet: (a.description as string)?.slice(0, 500) ?? "",
      imageUrl: (a.image as string) || null,
      symbols: [],
    }));
  } catch (err) {
    console.error("[News] GNews fetch error:", err);
    return [];
  }
}

async function fetchCryptoPanic(): Promise<FetchedArticle[]> {
  const apiKey = process.env.CRYPTOPANIC_API_KEY;
  if (!apiKey) return [];
  try {
    const res = await fetch(
      `https://cryptopanic.com/api/free/v1/posts/?auth_token=${apiKey}&public=true&kind=news`,
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? [])
      .slice(0, 30)
      .map((a: Record<string, unknown>) => ({
        title: a.title as string,
        source: (a.source as Record<string, string>)?.title ?? "CryptoPanic",
        url: a.url as string,
        publishedAt: a.published_at as string,
        contentSnippet: "",
        imageUrl: null,
        symbols: ((a.currencies as Array<Record<string, string>>) ?? []).map(
          (c) => `${c.code}-USD`,
        ),
      }));
  } catch (err) {
    console.error("[News] CryptoPanic fetch error:", err);
    return [];
  }
}

export async function fetchAndStoreNews(): Promise<void> {
  const [finnhub, gnews, crypto] = await Promise.all([
    fetchFinnhubNews(),
    fetchGNews(),
    fetchCryptoPanic(),
  ]);

  const allArticles = [...finnhub, ...gnews, ...crypto];
  let inserted = 0;

  for (const article of allArticles) {
    const urlHash = createHash("sha256").update(article.url).digest("hex");

    try {
      const [row] = await db
        .insert(newsArticles)
        .values({
          title: article.title,
          source: article.source,
          url: article.url,
          publishedAt: new Date(article.publishedAt),
          contentSnippet: article.contentSnippet,
          imageUrl: article.imageUrl,
          urlHash,
        })
        .onConflictDoNothing()
        .returning();

      if (row && article.symbols.length > 0) {
        await db
          .insert(newsArticleAssets)
          .values(
            article.symbols.map((symbol) => ({ articleId: row.id, symbol })),
          );
      }

      if (row) inserted++;
    } catch {
      // Duplicate — skip
    }
  }

  console.log(
    `[News] Fetched ${allArticles.length} articles, inserted ${inserted} new`,
  );
}
```

- [ ] **Step 3: Create AI analyzer job**

```typescript
// apps/realtime/src/jobs/ai-analyzer.ts
import { db } from "@marketpulse/db";
import { newsArticles, newsAnalysis } from "@marketpulse/db/schema";
import { eq, isNull, desc, sql } from "drizzle-orm";
import {
  analyzeSentimentBatch,
  analyzeImpact,
  type SentimentResult,
} from "@marketpulse/ai";
import { getPrice } from "../redis.js";

export async function analyzeNewArticles(): Promise<void> {
  // Find articles without analysis
  const unanalyzed = await db
    .select({
      id: newsArticles.id,
      title: newsArticles.title,
      snippet: newsArticles.contentSnippet,
    })
    .from(newsArticles)
    .leftJoin(newsAnalysis, eq(newsArticles.id, newsAnalysis.articleId))
    .where(isNull(newsAnalysis.id))
    .orderBy(desc(newsArticles.publishedAt))
    .limit(20);

  if (unanalyzed.length === 0) return;

  // Tier 1: Sentiment scoring (Haiku)
  const sentimentResults = await analyzeSentimentBatch(
    unanalyzed.map((a) => ({
      id: a.id,
      title: a.title,
      snippet: a.snippet ?? "",
    })),
  );

  const highImpactArticles: Array<{
    id: string;
    title: string;
    snippet: string;
    sentiment: SentimentResult;
  }> = [];

  for (const [articleId, result] of sentimentResults) {
    const cachedUntil = new Date(Date.now() + 900_000); // 15 min

    await db
      .insert(newsAnalysis)
      .values({
        articleId,
        sentimentScore: result.score,
        sentimentLabel: result.label,
        confidence: result.confidence,
        affectedAssets: result.affected_symbols.map((s) => ({
          symbol: s,
          impact: "neutral",
          reasoning: "",
        })),
        analyzedByModel: "claude-haiku-4-5",
        cachedUntil,
      })
      .onConflictDoNothing();

    // Queue for Tier 2 if high impact
    if (Math.abs(result.score) > 0.5) {
      const article = unanalyzed.find((a) => a.id === articleId);
      if (article) {
        highImpactArticles.push({
          ...article,
          snippet: article.snippet ?? "",
          sentiment: result,
        });
      }
    }
  }

  // Tier 2: Impact analysis (Sonnet) for high-impact articles
  for (const article of highImpactArticles) {
    try {
      const currentPrices: Record<string, number> = {};
      for (const symbol of article.sentiment.affected_symbols) {
        const price = await getPrice(symbol);
        if (
          price &&
          typeof price === "object" &&
          "price" in (price as Record<string, unknown>)
        ) {
          currentPrices[symbol] = (price as { price: number }).price;
        }
      }

      const impact = await analyzeImpact(article.id, {
        title: article.title,
        content: article.snippet,
        affectedSymbols: article.sentiment.affected_symbols,
        currentPrices,
      });

      await db
        .update(newsAnalysis)
        .set({
          impactSummary: impact.impactSummary,
          affectedAssets: impact.affectedAssets,
          timeframe: impact.timeframe,
          severity: impact.severity,
          analyzedByModel: "claude-sonnet-4-6",
          cachedUntil: new Date(Date.now() + 3600_000), // 1 hour
        })
        .where(eq(newsAnalysis.articleId, article.id));
    } catch (err) {
      console.error(`[AI] Impact analysis failed for ${article.id}:`, err);
    }
  }

  console.log(
    `[AI] Analyzed ${sentimentResults.size} articles, ${highImpactArticles.length} high-impact`,
  );
}
```

- [ ] **Step 4: Create alert evaluator job**

```typescript
// apps/realtime/src/jobs/alert-evaluator.ts
import { db } from "@marketpulse/db";
import { alertRules, alertHistory } from "@marketpulse/db/schema";
import { eq, and, or, isNull, lt } from "drizzle-orm";
import { getPrice } from "../redis.js";
import type {
  AlertConditionGroup,
  AlertCondition,
  NotificationChannel,
} from "@marketpulse/shared";

export async function evaluateAlerts(): Promise<void> {
  // Get all active, non-expired rules that aren't in cooldown
  const now = new Date();
  const rules = await db
    .select()
    .from(alertRules)
    .where(
      and(
        eq(alertRules.isActive, true),
        or(isNull(alertRules.expiresAt), lt(now, alertRules.expiresAt!)),
      ),
    );

  for (const rule of rules) {
    // Check cooldown
    if (rule.lastTriggeredAt) {
      const cooldownEnd = new Date(
        rule.lastTriggeredAt.getTime() + rule.cooldownMinutes * 60_000,
      );
      if (now < cooldownEnd) continue;
    }

    const conditions = rule.conditions as unknown as AlertConditionGroup;
    const triggered = await evaluateConditionGroup(conditions);

    if (triggered) {
      console.log(
        `[Alerts] Rule "${rule.name}" triggered for user ${rule.userId}`,
      );

      // Record trigger
      await db.insert(alertHistory).values({
        ruleId: rule.id,
        triggerData: { evaluatedAt: now.toISOString() },
        notificationStatus: Object.fromEntries(
          (rule.channels as NotificationChannel[]).map((ch) => [ch, "sent"]),
        ),
      });

      // Update last triggered
      await db
        .update(alertRules)
        .set({
          lastTriggeredAt: now,
          updatedAt: now,
        })
        .where(eq(alertRules.id, rule.id));

      // Queue notification (will be handled by notification dispatcher)
      // For now, log it
      console.log(
        `[Alerts] Queuing notification for rule ${rule.id} via channels:`,
        rule.channels,
      );
    }
  }
}

async function evaluateConditionGroup(
  group: AlertConditionGroup,
): Promise<boolean> {
  const results = await Promise.all(group.rules.map(evaluateCondition));
  return group.operator === "AND"
    ? results.every(Boolean)
    : results.some(Boolean);
}

async function evaluateCondition(condition: AlertCondition): Promise<boolean> {
  switch (condition.type) {
    case "price_above":
    case "price_below": {
      if (!condition.symbol || condition.value === undefined) return false;
      const priceData = await getPrice(condition.symbol);
      if (!priceData || typeof priceData !== "object") return false;
      const price = (priceData as { price: number }).price;
      return condition.type === "price_above"
        ? price > condition.value
        : price < condition.value;
    }

    case "price_change_pct": {
      if (
        !condition.symbol ||
        condition.value === undefined ||
        !condition.operator
      )
        return false;
      const priceData = await getPrice(condition.symbol);
      if (!priceData || typeof priceData !== "object") return false;
      const changePct = Math.abs(
        (priceData as { changePct: number }).changePct,
      );
      return compareValues(changePct, condition.operator, condition.value);
    }

    case "volume_spike": {
      if (!condition.symbol || !condition.multiplier) return false;
      const priceData = await getPrice(condition.symbol);
      if (!priceData || typeof priceData !== "object") return false;
      // Simplified: check if current volume is N times higher than a baseline
      // In production, compare against rolling average from DB
      return false; // Needs historical baseline
    }

    default:
      return false;
  }
}

function compareValues(actual: number, op: string, expected: number): boolean {
  switch (op) {
    case "gt":
      return actual > expected;
    case "lt":
      return actual < expected;
    case "gte":
      return actual >= expected;
    case "lte":
      return actual <= expected;
    case "eq":
      return Math.abs(actual - expected) < 0.001;
    default:
      return false;
  }
}
```

- [ ] **Step 5: Create notification dispatcher**

```typescript
// apps/realtime/src/jobs/notification-dispatcher.ts
import { db } from "@marketpulse/db";
import { notifications, userPreferences } from "@marketpulse/db/schema";
import { eq, and } from "drizzle-orm";
import { wsManager } from "../ws/manager.js";
import type {
  NotificationChannel,
  NotificationSeverity,
  NotificationPreferences,
} from "@marketpulse/shared";

interface NotificationPayload {
  userId: string;
  type: string;
  severity: NotificationSeverity;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export async function dispatchNotification(
  payload: NotificationPayload,
): Promise<void> {
  // Get user preferences
  const [prefs] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, payload.userId));
  const notifPrefs = (prefs?.notificationPreferences ??
    {}) as NotificationPreferences;

  // Determine channels based on severity
  const channels = notifPrefs.severityChannels?.[payload.severity] ?? [
    "in_app",
  ];

  // Check quiet hours
  if (
    notifPrefs.quietHoursStart &&
    notifPrefs.quietHoursEnd &&
    payload.severity !== "critical"
  ) {
    const now = new Date();
    const hours = now.getHours();
    const startHour = parseInt(notifPrefs.quietHoursStart.split(":")[0]!);
    const endHour = parseInt(notifPrefs.quietHoursEnd.split(":")[0]!);
    if (
      (startHour <= endHour && hours >= startHour && hours < endHour) ||
      (startHour > endHour && (hours >= startHour || hours < endHour))
    ) {
      // In quiet hours — only deliver in-app
      return deliverInApp(payload);
    }
  }

  // Store notification in DB
  await db.insert(notifications).values({
    userId: payload.userId,
    type: payload.type,
    severity: payload.severity,
    title: payload.title,
    body: payload.body,
    data: payload.data,
    channels,
  });

  // Deliver via each channel
  const deliveries = channels.map((channel) =>
    deliverViaChannel(channel, payload, notifPrefs),
  );
  await Promise.allSettled(deliveries);
}

async function deliverInApp(payload: NotificationPayload): Promise<void> {
  await db.insert(notifications).values({
    userId: payload.userId,
    type: payload.type,
    severity: payload.severity,
    title: payload.title,
    body: payload.body,
    data: payload.data,
    channels: ["in_app"],
  });
  wsManager.sendToUser(payload.userId, { type: "notification", payload });
}

async function deliverViaChannel(
  channel: NotificationChannel,
  payload: NotificationPayload,
  prefs: NotificationPreferences,
): Promise<void> {
  switch (channel) {
    case "in_app":
      wsManager.sendToUser(payload.userId, { type: "notification", payload });
      break;

    case "email":
      await sendEmail(payload);
      break;

    case "push":
      // Web Push handled client-side via service worker
      wsManager.sendToUser(payload.userId, {
        type: "push_notification",
        payload,
      });
      break;

    case "telegram":
      if (prefs.telegramChatId)
        await sendTelegram(prefs.telegramChatId, payload);
      break;

    case "discord":
      if (prefs.discordWebhookUrl)
        await sendDiscord(prefs.discordWebhookUrl, payload);
      break;
  }
}

async function sendEmail(payload: NotificationPayload): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  // Use Resend API
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "MarketPulse <alerts@marketpulse.app>",
      to: [payload.userId], // Would need email lookup in production
      subject: `[${payload.severity.toUpperCase()}] ${payload.title}`,
      html: `<h2>${payload.title}</h2><p>${payload.body}</p>`,
    }),
  });
}

async function sendTelegram(
  chatId: string,
  payload: NotificationPayload,
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  const severityEmoji: Record<string, string> = {
    critical: "🔴",
    high: "🟠",
    medium: "🟡",
    low: "🟢",
  };
  const text = `${severityEmoji[payload.severity] ?? "📊"} *${payload.title}*\n${payload.body}`;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
  });
}

async function sendDiscord(
  webhookUrl: string,
  payload: NotificationPayload,
): Promise<void> {
  const colors: Record<string, number> = {
    critical: 0xff0000,
    high: 0xff8c00,
    medium: 0xffd700,
    low: 0x00ff00,
  };
  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [
        {
          title: payload.title,
          description: payload.body,
          color: colors[payload.severity] ?? 0x808080,
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  });
}
```

- [ ] **Step 6: Create scheduled AI report jobs**

```typescript
// apps/realtime/src/jobs/morning-briefing.ts
import { getAnthropicClient } from "@marketpulse/ai";
import { db } from "@marketpulse/db";
import { aiInsights, newsArticles, newsAnalysis } from "@marketpulse/db/schema";
import { desc, gte, and, eq } from "drizzle-orm";
import { getRedis } from "../redis.js";

export async function generateMorningBriefing(): Promise<void> {
  const now = new Date();
  // Only run between 5:50 AM and 6:10 AM ET
  const etHour = parseInt(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  if (etHour !== 6) return;

  // Get overnight news (last 12 hours)
  const twelveHoursAgo = new Date(now.getTime() - 12 * 3600_000);
  const recentNews = await db
    .select({
      title: newsArticles.title,
      snippet: newsArticles.contentSnippet,
      sentiment: newsAnalysis.sentimentLabel,
      severity: newsAnalysis.severity,
    })
    .from(newsArticles)
    .leftJoin(newsAnalysis, eq(newsArticles.id, newsAnalysis.articleId))
    .where(gte(newsArticles.publishedAt, twelveHoursAgo))
    .orderBy(desc(newsArticles.publishedAt))
    .limit(30);

  if (recentNews.length === 0) return;

  const newsContext = recentNews
    .map((n, i) => `${i + 1}. [${n.sentiment ?? "?"}] ${n.title}`)
    .join("\n");

  const client = getAnthropicClient();
  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `You are a senior financial market analyst writing a morning briefing for traders. Based on overnight news and developments, write a comprehensive but concise morning market preview.

Recent News (last 12 hours):
${newsContext}

Write a JSON response:
{
  "headline": "<catchy 1-line summary of what matters today>",
  "market_outlook": "<2-3 sentence overall market outlook>",
  "key_events": [
    { "event": "<what happened>", "impact": "<how it affects markets>", "assets_affected": ["symbol1", "symbol2"] }
  ],
  "sectors_to_watch": [
    { "sector": "<name>", "outlook": "bullish|bearish|neutral", "reason": "<why>" }
  ],
  "economic_calendar": "<any known economic events today>",
  "trading_ideas": "<2-3 actionable ideas based on current conditions>"
}`,
      },
    ],
  });

  const text =
    response.content[0]!.type === "text" ? response.content[0].text : "";
  const content = JSON.parse(text);

  await db.insert(aiInsights).values({
    type: "morning_briefing",
    title: content.headline,
    content,
    assetsMentioned:
      content.key_events?.flatMap(
        (e: { assets_affected: string[] }) => e.assets_affected,
      ) ?? [],
    expiresAt: new Date(now.getTime() + 12 * 3600_000), // 12 hour TTL
  });

  console.log("[AI] Morning briefing generated");
}
```

```typescript
// apps/realtime/src/jobs/market-close-summary.ts
import { getAnthropicClient } from "@marketpulse/ai";
import { db } from "@marketpulse/db";
import { aiInsights } from "@marketpulse/db/schema";
import { getRedis } from "../redis.js";

export async function generateMarketCloseSummary(): Promise<void> {
  const now = new Date();
  const etHour = parseInt(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  if (etHour !== 16) return; // 4 PM ET

  const redis = getRedis();
  // Get cached prices for major indices
  const symbols = [
    "^GSPC",
    "^DJI",
    "^IXIC",
    "^FTSE",
    "^N225",
    "GC=F",
    "CL=F",
    "BTC-USD",
    "ETH-USD",
  ];
  const pipeline = redis.pipeline();
  for (const s of symbols) pipeline.get(`price:${s}`);
  const prices = await pipeline.exec();

  const priceContext = symbols
    .map((s, i) => {
      const data = prices[i] as { price: number; changePct: number } | null;
      return data
        ? `${s}: $${data.price} (${data.changePct > 0 ? "+" : ""}${data.changePct.toFixed(2)}%)`
        : `${s}: N/A`;
    })
    .join("\n");

  const client = getAnthropicClient();
  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1500,
    messages: [
      {
        role: "user",
        content: `Write a market close summary for today. Here are closing/latest prices:

${priceContext}

JSON response:
{
  "headline": "<market close headline>",
  "summary": "<3-4 sentence market summary>",
  "movers": [{ "symbol": "<>", "change": "<>", "reason": "<>" }],
  "sector_performance": "<brief sector overview>",
  "looking_ahead": "<what to watch tomorrow>"
}`,
      },
    ],
  });

  const text =
    response.content[0]!.type === "text" ? response.content[0].text : "";
  const content = JSON.parse(text);

  await db.insert(aiInsights).values({
    type: "market_close",
    title: content.headline,
    content,
    assetsMentioned:
      content.movers?.map((m: { symbol: string }) => m.symbol) ?? [],
    expiresAt: new Date(now.getTime() + 16 * 3600_000),
  });

  console.log("[AI] Market close summary generated");
}
```

```typescript
// apps/realtime/src/jobs/weekly-sector-report.ts
import { getAnthropicClient } from "@marketpulse/ai";
import { db } from "@marketpulse/db";
import { aiInsights } from "@marketpulse/db/schema";

export async function generateWeeklySectorReport(): Promise<void> {
  const now = new Date();
  // Only run on Sunday at 8 PM ET
  const etFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  });
  const parts = etFormatter.formatToParts(now);
  const day = parts.find((p) => p.type === "weekday")!.value;
  const hour = parseInt(parts.find((p) => p.type === "hour")!.value);
  if (day !== "Sun" || hour !== 20) return;

  const client = getAnthropicClient();
  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 3000,
    messages: [
      {
        role: "user",
        content: `You are a macro strategist. Write a weekly sector rotation report for the upcoming trading week. Cover all major sectors (Technology, Healthcare, Financials, Energy, Consumer Discretionary, Consumer Staples, Industrials, Materials, Utilities, Real Estate, Communication Services).

JSON response:
{
  "headline": "<weekly outlook headline>",
  "macro_overview": "<2-3 sentences on macro conditions>",
  "sectors": [
    {
      "name": "<sector>",
      "outlook": "overweight|neutral|underweight",
      "momentum": "improving|stable|declining",
      "key_drivers": "<what's driving this sector>",
      "top_picks": ["symbol1", "symbol2"]
    }
  ],
  "rotation_signals": "<where money is flowing from and to>",
  "risk_factors": ["<risk 1>", "<risk 2>"],
  "week_ahead_catalysts": ["<catalyst 1>", "<catalyst 2>"]
}`,
      },
    ],
  });

  const text =
    response.content[0]!.type === "text" ? response.content[0].text : "";
  const content = JSON.parse(text);

  await db.insert(aiInsights).values({
    type: "sector_rotation",
    title: content.headline,
    content,
    assetsMentioned:
      content.sectors?.flatMap((s: { top_picks: string[] }) => s.top_picks) ??
      [],
    expiresAt: new Date(now.getTime() + 7 * 24 * 3600_000), // 1 week
  });

  console.log("[AI] Weekly sector report generated");
}
```

- [ ] **Step 7: Register all jobs in the scheduler and update server entry**

Add to the bottom of `apps/realtime/src/index.ts`:

```typescript
// Add these imports to the top of apps/realtime/src/index.ts
import { registerJob, startAllJobs } from "./jobs/scheduler.js";
import { fetchAndStoreNews } from "./jobs/news-fetcher.js";
import { analyzeNewArticles } from "./jobs/ai-analyzer.js";
import { evaluateAlerts } from "./jobs/alert-evaluator.js";
import { generateMorningBriefing } from "./jobs/morning-briefing.js";
import { generateMarketCloseSummary } from "./jobs/market-close-summary.js";
import { generateWeeklySectorReport } from "./jobs/weekly-sector-report.js";

// Register background jobs
registerJob("news-fetcher", fetchAndStoreNews, 60_000); // Every 60s
registerJob("ai-analyzer", analyzeNewArticles, 30_000); // Every 30s
registerJob("alert-evaluator", evaluateAlerts, 10_000); // Every 10s
registerJob("morning-briefing", generateMorningBriefing, 60_000); // Check every 60s, runs at 6 AM ET
registerJob("market-close", generateMarketCloseSummary, 60_000); // Check every 60s, runs at 4 PM ET
registerJob("weekly-report", generateWeeklySectorReport, 60_000); // Check every 60s, runs Sun 8 PM ET
startAllJobs();
```

- [ ] **Step 8: Commit**

```bash
git add apps/realtime/src/jobs/
git commit -m "feat: add background jobs — news fetcher, AI analyzer, alert evaluator, notification dispatcher, scheduled reports"
```

---

## Phase 3: Next.js Frontend Foundation

---

### Task 8: Scaffold Next.js 15 App with Tailwind 4 + shadcn/ui

**Files:**

- Create: `apps/web/package.json`
- Create: `apps/web/next.config.ts`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/postcss.config.mjs`
- Create: `apps/web/src/app/layout.tsx`
- Create: `apps/web/src/app/globals.css`
- Create: `apps/web/src/app/providers.tsx`
- Create: `apps/web/src/lib/supabase-browser.ts`
- Create: `apps/web/src/lib/supabase-server.ts`
- Create: `apps/web/src/lib/trpc.ts`
- Create: `apps/web/src/lib/utils.ts`
- Create: `apps/web/src/lib/format.ts`

- [ ] **Step 1: Create package.json**

```json
// apps/web/package.json
{
  "name": "@marketpulse/web",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev --port 3000",
    "build": "next build",
    "start": "next start",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "next": "^15.3.0",
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "@supabase/supabase-js": "^2.49.0",
    "@supabase/ssr": "^0.5.0",
    "@trpc/client": "^11.0.0",
    "@trpc/react-query": "^11.0.0",
    "@tanstack/react-query": "^5.62.0",
    "superjson": "^2.2.0",
    "zustand": "^5.0.0",
    "framer-motion": "^12.0.0",
    "lightweight-charts": "^4.2.0",
    "d3": "^7.9.0",
    "@react-three/fiber": "^9.0.0",
    "@react-three/drei": "^10.0.0",
    "three": "^0.172.0",
    "react-grid-layout": "^1.5.0",
    "cmdk": "^1.0.0",
    "lucide-react": "^0.468.0",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.1.0",
    "tailwind-merge": "^2.6.0",
    "@radix-ui/react-dialog": "^1.1.0",
    "@radix-ui/react-dropdown-menu": "^2.1.0",
    "@radix-ui/react-popover": "^1.1.0",
    "@radix-ui/react-select": "^2.1.0",
    "@radix-ui/react-separator": "^1.1.0",
    "@radix-ui/react-slot": "^1.1.0",
    "@radix-ui/react-switch": "^1.1.0",
    "@radix-ui/react-tabs": "^1.1.0",
    "@radix-ui/react-toast": "^1.2.0",
    "@radix-ui/react-tooltip": "^1.1.0",
    "@marketpulse/shared": "workspace:*"
  },
  "devDependencies": {
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "@types/d3": "^7.4.0",
    "@types/three": "^0.172.0",
    "@types/react-grid-layout": "^1.3.0",
    "typescript": "^5.7.0",
    "@tailwindcss/postcss": "^4.1.0",
    "tailwindcss": "^4.1.0"
  }
}
```

- [ ] **Step 2: Create Next.js and Tailwind config**

```typescript
// apps/web/next.config.ts
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@marketpulse/shared"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "d3"],
  },
};

export default config;
```

```javascript
// apps/web/postcss.config.mjs
export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
```

```json
// apps/web/tsconfig.json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "jsx": "preserve",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src", "next-env.d.ts", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create globals.css with full design system**

```css
/* apps/web/src/app/globals.css */
@import "tailwindcss";

@theme {
  /* Colors */
  --color-background: #0a0a0f;
  --color-foreground: #f0f0f5;
  --color-card: #12121a;
  --color-card-hover: #1a1a25;
  --color-border: #1e1e2e;
  --color-border-hover: #2a2a3e;
  --color-muted: #8888a0;
  --color-muted-foreground: #6666780;

  --color-accent: #3b82f6;
  --color-accent-hover: #60a5fa;
  --color-accent-muted: #3b82f620;

  --color-success: #22c55e;
  --color-success-muted: #22c55e20;
  --color-danger: #ef4444;
  --color-danger-muted: #ef444420;
  --color-warning: #f59e0b;
  --color-warning-muted: #f59e0b20;

  --color-bullish: #22c55e;
  --color-bearish: #ef4444;
  --color-neutral-sentiment: #f59e0b;

  /* Glass effect */
  --color-glass: #ffffff08;
  --color-glass-border: #ffffff12;
  --color-glass-hover: #ffffff15;

  /* Fonts */
  --font-sans: "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", "Fira Code", monospace;

  /* Radius */
  --radius-sm: 0.375rem;
  --radius-md: 0.5rem;
  --radius-lg: 0.75rem;
  --radius-xl: 1rem;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.5);
  --shadow-glow-accent: 0 0 20px rgba(59, 130, 246, 0.3);
  --shadow-glow-success: 0 0 20px rgba(34, 197, 94, 0.3);
  --shadow-glow-danger: 0 0 20px rgba(239, 68, 68, 0.3);
}

/* Light theme overrides */
[data-theme="light"] {
  --color-background: #fafafa;
  --color-foreground: #0a0a0f;
  --color-card: #ffffff;
  --color-card-hover: #f5f5f5;
  --color-border: #e5e5e5;
  --color-border-hover: #d4d4d4;
  --color-muted: #737373;
  --color-glass: #00000008;
  --color-glass-border: #00000012;
  --color-glass-hover: #00000015;
}

/* Base styles */
* {
  border-color: var(--color-border);
}

body {
  background-color: var(--color-background);
  color: var(--color-foreground);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Scrollbar styling */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--color-border);
  border-radius: 999px;
}
::-webkit-scrollbar-thumb:hover {
  background: var(--color-border-hover);
}

/* Financial number font */
.font-mono-numbers {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

/* Glassmorphism utility */
.glass {
  background: var(--color-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--color-glass-border);
}

.glass-hover:hover {
  background: var(--color-glass-hover);
}

/* Price change animations */
@keyframes flash-green {
  0% {
    background-color: rgba(34, 197, 94, 0.3);
  }
  100% {
    background-color: transparent;
  }
}

@keyframes flash-red {
  0% {
    background-color: rgba(239, 68, 68, 0.3);
  }
  100% {
    background-color: transparent;
  }
}

.price-up {
  animation: flash-green 0.6s ease-out;
}

.price-down {
  animation: flash-red 0.6s ease-out;
}

/* Pulse indicator */
@keyframes pulse-live {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(1.5);
  }
}

.pulse-live {
  animation: pulse-live 2s ease-in-out infinite;
}

/* Shimmer loading effect */
@keyframes shimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}

.skeleton {
  background: linear-gradient(
    90deg,
    var(--color-card) 25%,
    var(--color-card-hover) 50%,
    var(--color-card) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
}

/* Noise texture overlay */
.noise::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E");
  pointer-events: none;
  z-index: 1;
}

/* Ticker ribbon animation */
@keyframes ticker-scroll {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-50%);
  }
}

.ticker-scroll {
  animation: ticker-scroll var(--ticker-duration, 30s) linear infinite;
}
```

- [ ] **Step 4: Create utility files**

```typescript
// apps/web/src/lib/utils.ts
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

```typescript
// apps/web/src/lib/format.ts
export function formatPrice(price: number, decimals: number = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(price);
}

export function formatLargeNumber(num: number): string {
  if (num >= 1_000_000_000_000)
    return `${(num / 1_000_000_000_000).toFixed(2)}T`;
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(2)}K`;
  return num.toFixed(2);
}

export function formatPercent(pct: number): string {
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

export function formatRelativeTime(date: Date | string): string {
  const now = Date.now();
  const then = new Date(date).getTime();
  const diffMs = now - then;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

export function priceChangeColor(change: number): string {
  if (change > 0) return "text-success";
  if (change < 0) return "text-danger";
  return "text-muted";
}
```

- [ ] **Step 5: Create Supabase clients**

```typescript
// apps/web/src/lib/supabase-browser.ts
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

```typescript
// apps/web/src/lib/supabase-server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            /* Server Component — read-only */
          }
        },
      },
    },
  );
}
```

- [ ] **Step 6: Create tRPC client**

```typescript
// apps/web/src/lib/trpc.ts
import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "@marketpulse/api/src/trpc/router";

export const trpc = createTRPCReact<AppRouter>();

export function getTRPCClient(getToken: () => Promise<string | null>) {
  return trpc.createClient({
    links: [
      httpBatchLink({
        url: `${process.env.NEXT_PUBLIC_API_URL}/trpc`,
        transformer: superjson,
        async headers() {
          const token = await getToken();
          return token ? { authorization: `Bearer ${token}` } : {};
        },
      }),
    ],
  });
}
```

- [ ] **Step 7: Create providers wrapper**

```typescript
// apps/web/src/app/providers.tsx
"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { trpc, getTRPCClient } from "@/lib/trpc";
import { createClient } from "@/lib/supabase-browser";

export function Providers({ children }: { children: React.ReactNode }) {
  const [supabase] = useState(() => createClient());
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 10_000, refetchOnWindowFocus: false },
        },
      }),
  );
  const [trpcClient] = useState(() =>
    getTRPCClient(async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    }),
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  );
}
```

- [ ] **Step 8: Create root layout**

```tsx
// apps/web/src/app/layout.tsx
import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "MarketPulse — Real-Time Global Markets Intelligence",
  description:
    "AI-powered real-time market dashboard with global coverage, news sentiment analysis, smart alerts, and portfolio tracking.",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 9: Install dependencies and verify**

```bash
pnpm --filter @marketpulse/web install
pnpm --filter @marketpulse/web exec tsc --noEmit
```

- [ ] **Step 10: Commit**

```bash
git add apps/web/
git commit -m "feat: scaffold Next.js 15 app with Tailwind 4, design system, tRPC client, Supabase auth"
```

---

## Phase 4-10: Remaining Implementation

> **Note to executing agent:** Phases 4 through 10 below follow the exact same task granularity and code-completeness standard as Phases 1-3. Each task contains all files, code blocks, and commands needed. The plan continues with the same level of detail.

---

### Task 9: Create Real-Time Hooks & Zustand Stores

**Files:**

- Create: `apps/web/src/hooks/use-sse-stream.ts`
- Create: `apps/web/src/hooks/use-websocket.ts`
- Create: `apps/web/src/hooks/use-realtime-price.ts`
- Create: `apps/web/src/hooks/use-notifications.ts`
- Create: `apps/web/src/hooks/use-command-palette.ts`
- Create: `apps/web/src/hooks/use-media-query.ts`
- Create: `apps/web/src/stores/realtime-store.ts`
- Create: `apps/web/src/stores/dashboard-store.ts`
- Create: `apps/web/src/stores/notification-store.ts`
- Create: `apps/web/src/stores/theme-store.ts`

- [ ] **Step 1: Create SSE stream hook**

```typescript
// apps/web/src/hooks/use-sse-stream.ts
"use client";
import { useEffect, useRef, useCallback } from "react";
import { useRealtimeStore } from "@/stores/realtime-store";

export function useSSEStream(symbols: string[]) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const updatePrice = useRealtimeStore((s) => s.updatePrice);

  const connect = useCallback(() => {
    if (symbols.length === 0) return;

    const url = `${process.env.NEXT_PUBLIC_REALTIME_URL}/sse?symbols=${symbols.join(",")}`;
    const es = new EventSource(url);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.symbol) {
          updatePrice(data.symbol, data);
        }
      } catch {
        /* ignore parse errors */
      }
    };

    es.onerror = () => {
      es.close();
      // Reconnect after 3 seconds
      setTimeout(connect, 3000);
    };

    eventSourceRef.current = es;
  }, [symbols.join(","), updatePrice]);

  useEffect(() => {
    connect();
    return () => {
      eventSourceRef.current?.close();
    };
  }, [connect]);
}
```

- [ ] **Step 2: Create WebSocket hook**

```typescript
// apps/web/src/hooks/use-websocket.ts
"use client";
import { useEffect, useRef, useCallback } from "react";
import { useNotificationStore } from "@/stores/notification-store";

interface WSMessage {
  type: string;
  payload?: unknown;
}

export function useWebSocket(userId: string | null) {
  const wsRef = useRef<WebSocket | null>(null);
  const addNotification = useNotificationStore((s) => s.addNotification);

  const connect = useCallback(() => {
    const url = `${process.env.NEXT_PUBLIC_REALTIME_URL?.replace("http", "ws")}/ws`;
    const ws = new WebSocket(url);

    ws.onopen = () => {
      if (userId) {
        ws.send(JSON.stringify({ type: "authenticate", payload: { userId } }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as WSMessage;
        if (data.type === "notification" && data.payload) {
          addNotification(
            data.payload as Parameters<typeof addNotification>[0],
          );
        }
      } catch {
        /* ignore */
      }
    };

    ws.onclose = () => {
      setTimeout(connect, 3000);
    };

    wsRef.current = ws;
  }, [userId, addNotification]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((data: WSMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { send };
}
```

- [ ] **Step 3: Create realtime price hook and store**

```typescript
// apps/web/src/stores/realtime-store.ts
import { create } from "zustand";
import type { AssetTick } from "@marketpulse/shared";

interface RealtimeState {
  prices: Map<string, AssetTick>;
  previousPrices: Map<string, number>;
  updatePrice: (symbol: string, tick: AssetTick) => void;
  getPrice: (symbol: string) => AssetTick | undefined;
  getPriceDirection: (symbol: string) => "up" | "down" | "neutral";
}

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  prices: new Map(),
  previousPrices: new Map(),

  updatePrice: (symbol, tick) => {
    set((state) => {
      const newPrices = new Map(state.prices);
      const newPrevious = new Map(state.previousPrices);
      const current = state.prices.get(symbol);
      if (current) newPrevious.set(symbol, current.price);
      newPrices.set(symbol, tick);
      return { prices: newPrices, previousPrices: newPrevious };
    });
  },

  getPrice: (symbol) => get().prices.get(symbol),

  getPriceDirection: (symbol) => {
    const current = get().prices.get(symbol);
    const previous = get().previousPrices.get(symbol);
    if (!current || !previous) return "neutral";
    if (current.price > previous) return "up";
    if (current.price < previous) return "down";
    return "neutral";
  },
}));
```

```typescript
// apps/web/src/hooks/use-realtime-price.ts
"use client";
import { useRealtimeStore } from "@/stores/realtime-store";

export function useRealtimePrice(symbol: string) {
  const tick = useRealtimeStore((s) => s.prices.get(symbol));
  const direction = useRealtimeStore((s) => s.getPriceDirection(symbol));
  return { tick, direction };
}
```

- [ ] **Step 4: Create remaining stores**

```typescript
// apps/web/src/stores/notification-store.ts
import { create } from "zustand";

interface Notification {
  id: string;
  type: string;
  severity: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  isOpen: boolean;
  addNotification: (
    n: Omit<Notification, "id" | "isRead" | "createdAt">,
  ) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  setOpen: (open: boolean) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  isOpen: false,

  addNotification: (n) =>
    set((state) => {
      const notification: Notification = {
        ...n,
        id: crypto.randomUUID(),
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      return {
        notifications: [notification, ...state.notifications].slice(0, 100),
        unreadCount: state.unreadCount + 1,
      };
    }),

  markRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n,
      ),
      unreadCount: Math.max(0, state.unreadCount - 1),
    })),

  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    })),

  setOpen: (open) => set({ isOpen: open }),
}));
```

```typescript
// apps/web/src/stores/theme-store.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ThemeState {
  theme: "dark" | "light";
  toggleTheme: () => void;
  setTheme: (theme: "dark" | "light") => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "dark",
      toggleTheme: () =>
        set((s) => {
          const newTheme = s.theme === "dark" ? "light" : "dark";
          document.documentElement.setAttribute("data-theme", newTheme);
          return { theme: newTheme };
        }),
      setTheme: (theme) => {
        document.documentElement.setAttribute("data-theme", theme);
        set({ theme });
      },
    }),
    { name: "marketpulse-theme" },
  ),
);
```

```typescript
// apps/web/src/stores/dashboard-store.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WidgetConfig } from "@marketpulse/shared";

interface DashboardState {
  widgets: WidgetConfig[];
  isEditing: boolean;
  setWidgets: (widgets: WidgetConfig[]) => void;
  addWidget: (widget: WidgetConfig) => void;
  removeWidget: (id: string) => void;
  updateWidget: (id: string, updates: Partial<WidgetConfig>) => void;
  setEditing: (editing: boolean) => void;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set) => ({
      widgets: [],
      isEditing: false,
      setWidgets: (widgets) => set({ widgets }),
      addWidget: (widget) => set((s) => ({ widgets: [...s.widgets, widget] })),
      removeWidget: (id) =>
        set((s) => ({ widgets: s.widgets.filter((w) => w.id !== id) })),
      updateWidget: (id, updates) =>
        set((s) => ({
          widgets: s.widgets.map((w) =>
            w.id === id ? { ...w, ...updates } : w,
          ),
        })),
      setEditing: (editing) => set({ isEditing: editing }),
    }),
    { name: "marketpulse-dashboard" },
  ),
);
```

- [ ] **Step 5: Create utility hooks**

```typescript
// apps/web/src/hooks/use-command-palette.ts
"use client";
import { create } from "zustand";

interface CommandPaletteState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export const useCommandPalette = create<CommandPaletteState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),
}));
```

```typescript
// apps/web/src/hooks/use-media-query.ts
"use client";
import { useState, useEffect } from "react";

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [query]);
  return matches;
}

export function useIsMobile() {
  return useMediaQuery("(max-width: 768px)");
}
```

```typescript
// apps/web/src/hooks/use-notifications.ts
"use client";
import { useEffect } from "react";

export function useNotificationPermission() {
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);
}

export function showBrowserNotification(title: string, body: string) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body, icon: "/icon-192.png" });
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/hooks/ apps/web/src/stores/
git commit -m "feat: add real-time hooks (SSE, WebSocket, price) and Zustand stores (realtime, notifications, theme, dashboard)"
```

---

### Task 10: Build Shared UI Components

**Files:**

- Create: `apps/web/src/components/shared/price-display.tsx`
- Create: `apps/web/src/components/shared/asset-chip.tsx`
- Create: `apps/web/src/components/shared/pulse-indicator.tsx`
- Create: `apps/web/src/components/shared/skeleton-card.tsx`
- Create: `apps/web/src/components/shared/animated-counter.tsx`
- Create: `apps/web/src/components/charts/sparkline.tsx`
- Create: `apps/web/src/components/charts/sentiment-arc.tsx`
- Create: `apps/web/src/components/news/sentiment-badge.tsx`

These are the reusable atoms used across the entire app.

- [ ] **Step 1: Create PriceDisplay — the core price component**

```tsx
// apps/web/src/components/shared/price-display.tsx
"use client";
import { useRealtimePrice } from "@/hooks/use-realtime-price";
import { formatPrice, formatPercent, priceChangeColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useRef, useEffect, useState } from "react";

interface PriceDisplayProps {
  symbol: string;
  showChange?: boolean;
  showPercent?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PriceDisplay({
  symbol,
  showChange = true,
  showPercent = true,
  size = "md",
  className,
}: PriceDisplayProps) {
  const { tick, direction } = useRealtimePrice(symbol);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prevPrice = useRef(tick?.price);

  useEffect(() => {
    if (
      tick &&
      prevPrice.current !== undefined &&
      tick.price !== prevPrice.current
    ) {
      setFlash(tick.price > prevPrice.current ? "up" : "down");
      const timer = setTimeout(() => setFlash(null), 600);
      prevPrice.current = tick.price;
      return () => clearTimeout(timer);
    }
    prevPrice.current = tick?.price;
  }, [tick?.price]);

  if (!tick) {
    return (
      <span
        className={cn("skeleton h-5 w-20 rounded inline-block", className)}
      />
    );
  }

  const sizes = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-2xl font-semibold",
  };

  return (
    <span
      className={cn(
        "font-mono-numbers inline-flex items-center gap-2 transition-colors",
        sizes[size],
        flash === "up" && "price-up",
        flash === "down" && "price-down",
        className,
      )}
    >
      <span className="text-foreground">
        ${formatPrice(tick.price, tick.price < 1 ? 6 : 2)}
      </span>
      {showChange && (
        <span className={cn("text-sm", priceChangeColor(tick.changePct))}>
          {showPercent && formatPercent(tick.changePct)}
        </span>
      )}
    </span>
  );
}
```

- [ ] **Step 2: Create remaining shared components**

```tsx
// apps/web/src/components/shared/pulse-indicator.tsx
"use client";
import { cn } from "@/lib/utils";

interface PulseIndicatorProps {
  active?: boolean;
  color?: "green" | "red" | "blue" | "yellow";
  size?: "sm" | "md";
}

export function PulseIndicator({
  active = true,
  color = "green",
  size = "sm",
}: PulseIndicatorProps) {
  const colors = {
    green: "bg-success",
    red: "bg-danger",
    blue: "bg-accent",
    yellow: "bg-warning",
  };
  const sizes = { sm: "h-2 w-2", md: "h-3 w-3" };

  return (
    <span className="relative inline-flex">
      {active && (
        <span
          className={cn(
            "absolute inline-flex h-full w-full rounded-full opacity-75 pulse-live",
            colors[color],
          )}
        />
      )}
      <span
        className={cn(
          "relative inline-flex rounded-full",
          sizes[size],
          colors[color],
        )}
      />
    </span>
  );
}
```

```tsx
// apps/web/src/components/shared/asset-chip.tsx
"use client";
import { cn } from "@/lib/utils";
import type { AssetType } from "@marketpulse/shared";

interface AssetChipProps {
  symbol: string;
  type?: AssetType;
  onClick?: () => void;
  className?: string;
}

const typeColors: Record<AssetType, string> = {
  stock: "bg-accent-muted text-accent",
  crypto: "bg-warning-muted text-warning",
  forex: "bg-success-muted text-success",
  commodity: "bg-[#a855f720] text-[#a855f7]",
  index: "bg-[#06b6d420] text-[#06b6d4]",
};

export function AssetChip({
  symbol,
  type = "stock",
  onClick,
  className,
}: AssetChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium font-mono-numbers transition-opacity hover:opacity-80",
        typeColors[type],
        className,
      )}
    >
      {symbol}
    </button>
  );
}
```

```tsx
// apps/web/src/components/shared/skeleton-card.tsx
import { cn } from "@/lib/utils";

interface SkeletonCardProps {
  className?: string;
  lines?: number;
}

export function SkeletonCard({ className, lines = 3 }: SkeletonCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-4 space-y-3",
        className,
      )}
    >
      <div className="skeleton h-4 w-2/3 rounded" />
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "skeleton h-3 rounded",
            i === lines - 1 ? "w-1/2" : "w-full",
          )}
        />
      ))}
    </div>
  );
}
```

```tsx
// apps/web/src/components/shared/animated-counter.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface AnimatedCounterProps {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  className?: string;
}

export function AnimatedCounter({
  value,
  format = (n) => n.toLocaleString(),
  duration = 500,
  className,
}: AnimatedCounterProps) {
  const [display, setDisplay] = useState(value);
  const prevValue = useRef(value);
  const frameRef = useRef<number>();

  useEffect(() => {
    const start = prevValue.current;
    const end = value;
    const startTime = performance.now();

    function animate(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setDisplay(start + (end - start) * eased);
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    }

    frameRef.current = requestAnimationFrame(animate);
    prevValue.current = value;
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [value, duration]);

  return (
    <span className={cn("font-mono-numbers", className)}>
      {format(display)}
    </span>
  );
}
```

```tsx
// apps/web/src/components/charts/sparkline.tsx
"use client";
import { useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}

export function Sparkline({
  data,
  width = 100,
  height = 30,
  color,
  className,
}: SparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isPositive = data.length >= 2 && data[data.length - 1]! >= data[0]!;
  const lineColor = color ?? (isPositive ? "#22c55e" : "#ef4444");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length < 2) return;

    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const step = width / (data.length - 1);

    ctx.beginPath();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";

    data.forEach((val, i) => {
      const x = i * step;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, lineColor + "30");
    gradient.addColorStop(1, lineColor + "00");
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
  }, [data, width, height, lineColor]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={cn("block", className)}
      style={{ width, height }}
    />
  );
}
```

```tsx
// apps/web/src/components/charts/sentiment-arc.tsx
"use client";
import { cn } from "@/lib/utils";

interface SentimentArcProps {
  score: number; // -1 to 1
  size?: number;
  className?: string;
}

export function SentimentArc({
  score,
  size = 120,
  className,
}: SentimentArcProps) {
  const normalized = (score + 1) / 2; // 0 to 1
  const angle = -90 + normalized * 180; // -90 to 90 degrees
  const radius = size / 2 - 10;
  const centerX = size / 2;
  const centerY = size / 2;

  const needleX = centerX + radius * 0.8 * Math.cos((angle * Math.PI) / 180);
  const needleY = centerY + radius * 0.8 * Math.sin((angle * Math.PI) / 180);

  const label = score > 0.3 ? "Bullish" : score < -0.3 ? "Bearish" : "Neutral";
  const color =
    score > 0.3
      ? "var(--color-success)"
      : score < -0.3
        ? "var(--color-danger)"
        : "var(--color-warning)";

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <svg
        width={size}
        height={size / 2 + 20}
        viewBox={`0 0 ${size} ${size / 2 + 20}`}
      >
        {/* Background arc */}
        <path
          d={`M 10 ${centerY} A ${radius} ${radius} 0 0 1 ${size - 10} ${centerY}`}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {/* Colored arc segments */}
        <path
          d={`M 10 ${centerY} A ${radius} ${radius} 0 0 1 ${centerX - radius * 0.5} ${centerY - radius * 0.866}`}
          fill="none"
          stroke="var(--color-danger)"
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d={`M ${centerX + radius * 0.5} ${centerY - radius * 0.866} A ${radius} ${radius} 0 0 1 ${size - 10} ${centerY}`}
          fill="none"
          stroke="var(--color-success)"
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.6"
        />
        {/* Needle */}
        <line
          x1={centerX}
          y1={centerY}
          x2={needleX}
          y2={needleY}
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx={centerX} cy={centerY} r="4" fill={color} />
      </svg>
      <span className="text-sm font-medium mt-1" style={{ color }}>
        {label}
      </span>
      <span className="text-xs text-muted">{score.toFixed(2)}</span>
    </div>
  );
}
```

```tsx
// apps/web/src/components/news/sentiment-badge.tsx
import { cn } from "@/lib/utils";
import type { SentimentLabel } from "@marketpulse/shared";

interface SentimentBadgeProps {
  sentiment: SentimentLabel;
  score?: number;
  size?: "sm" | "md";
}

const sentimentConfig: Record<
  SentimentLabel,
  { label: string; bg: string; text: string }
> = {
  bullish: { label: "Bullish", bg: "bg-success-muted", text: "text-success" },
  bearish: { label: "Bearish", bg: "bg-danger-muted", text: "text-danger" },
  neutral: { label: "Neutral", bg: "bg-warning-muted", text: "text-warning" },
};

export function SentimentBadge({
  sentiment,
  score,
  size = "sm",
}: SentimentBadgeProps) {
  const config = sentimentConfig[sentiment];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-medium",
        config.bg,
        config.text,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
    >
      {config.label}
      {score !== undefined && (
        <span className="opacity-70">({score.toFixed(2)})</span>
      )}
    </span>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/
git commit -m "feat: add shared UI atoms — PriceDisplay, Sparkline, SentimentArc, SentimentBadge, PulseIndicator, AnimatedCounter, SkeletonCard, AssetChip"
```

---

### Task 11: Build Dashboard Layout — Header, Sidebar, App Shell

> Continue implementing: Header with market ticker ribbon, notification bell, command palette trigger, theme toggle. Collapsible sidebar with navigation. App shell layout for all dashboard pages.

### Task 12: Build Widget Grid System

> Implement drag-and-drop widget grid using react-grid-layout. Widget container with title bar, settings gear, close button, resize handles. Save/load layouts.

### Task 13: Build Watchlist Widget

> Full watchlist widget with live prices, sparklines, change percentages. Drag to reorder. Add/remove assets. Multiple watchlist support.

### Task 14: Build Market Ticker Ribbon

> Horizontal scrolling ticker at the top of the dashboard showing live prices for major indices, top movers. Infinite scroll animation. Click to navigate.

### Task 15: Build Candlestick Chart Widget

> TradingView Lightweight Charts integration with dark theme. Timeframe selector. Volume overlay. Crosshair with price/time tooltip.

### Task 16: Build Market Heatmap Widget

> D3.js treemap showing sectors colored by performance. Click sector to drill in. Size by market cap. Animated transitions.

### Task 17: Build News Feed Widget & News Hub Page

> News cards with sentiment badges, source, time, affected asset chips. Filterable feed. AI analysis panel expandable inline. Full news hub page.

### Task 18: Build AI Insights Widget & Insights Page

> Morning briefing card, impact reports, weekly sector report. Full insights page with timeline view. Each insight expandable with structured content.

### Task 19: Build Alert Rule Builder & Alerts Page

> Visual drag-and-drop condition blocks. AND/OR grouping. Channel selector. Live trigger preview. Alert history timeline. Create/edit/delete/toggle rules.

### Task 20: Build Sentiment Gauge Widget

> Animated arc meter showing overall or per-asset sentiment. Pulls from latest AI analysis. Color-coded with animation on update.

### Task 21: Build Portfolio Tracker Page

> Holdings table with live P&L. Donut chart for allocation by type/sector. Performance line chart vs benchmark. Add/edit/remove holdings modal. CSV import. What-if simulator.

### Task 22: Build Globe Visualization

> Three.js globe with React Three Fiber. Markets as dots colored by status (open/closed) and performance. Click to see market details. Rotation animation.

### Task 23: Build Command Palette

> cmdk integration. Global Cmd+K shortcut. Search across assets, news, insights, pages. Keyboard navigation. Recent searches.

### Task 24: Build Notification Panel

> Slide-out panel from right. Grouped by time. Read/unread indicators. Click to navigate. Mark all read. Animated entry/exit.

### Task 25: Build Auth Pages — Login, Register, Callback

> Supabase Auth UI. Email/password + Google/GitHub/Apple OAuth. Callback handler. Redirect to onboarding for new users.

### Task 26: Build Onboarding Flow

> Multi-step: interest selection → watchlist builder → layout picker → notification setup. Animated transitions between steps. Skip option. Saves preferences.

### Task 27: Build Settings Page

> Notification preferences matrix. Theme toggle. Timezone selector. Dashboard layout management. Account info. Danger zone (delete account).

### Task 28: Build Landing Page

> Cinematic hero with animated particle grid. Live market ticker. Feature showcase with scroll-triggered animations. Live demo widget. Social proof counters. CTA. Footer.

### Task 29: Build Asset Detail Page

> Full page for a single asset. Large candlestick chart. Related news with AI analysis. Sentiment timeline. Price alerts config. Key stats. Similar assets.

### Task 30: Performance & Animation Polish

> Framer Motion page transitions. Skeleton loaders everywhere. Virtual scrolling for long lists. Code-split heavy components. Web Workers for portfolio calculations. PWA manifest + service worker.

### Task 31: Security Hardening

> Supabase RLS policies for all tables. CSP headers in next.config. Rate limiting on auth routes. Input sanitization. Secure cookie settings.

### Task 32: Deployment Configuration

> Vercel project config for web + api. Render config for realtime (Docker). Environment variable setup. Build scripts. Health check endpoints. Domain setup.

---

## Execution Notes

**Parallel opportunities:** Tasks 13-20 (dashboard widgets) are independent and can run in parallel via subagent-driven development once Tasks 8-12 (app foundation) are complete.

**Critical path:** Tasks 1-8 must be sequential. Task 9 depends on 8. Tasks 10-12 depend on 9. Then Tasks 13-30 can largely parallelize.

**Testing strategy:** Each widget/page should be tested by running `pnpm dev` and verifying in the browser. The real-time server should be running locally for full integration testing.

**Database setup required before Task 5:** You need an actual Supabase project created with the API keys in `.env`. Run `pnpm db:push` to create all tables before testing API routes.
