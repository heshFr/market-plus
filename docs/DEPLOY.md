# MarketPulse — Deploy & Launch Runbook

This is the practical step-by-step from "code in repo" to "marketpulse.app live."

---

## 1. Vercel — two projects, one repo

You'll create **two Vercel projects** pointing at the same monorepo:

### Project A — `marketpulse-web` (Next.js)
- **Root directory:** `apps/web`
- **Framework preset:** Next.js (auto-detected)
- **Build command:** `pnpm turbo build --filter=@marketpulse/web`
- **Install command:** `pnpm install`
- **Output directory:** `.next` (default)

### Project B — `marketpulse-api` (Hono via Vercel Function)
- **Root directory:** `apps/api`
- **Framework preset:** Other
- **Build command:** `pnpm turbo build --filter=@marketpulse/api`
- **Install command:** `pnpm install --frozen-lockfile=false`
- The repo's `apps/api/vercel.json` rewrites all paths to `/api/index.ts` (the Hono handler).

After both deploy:
- Note the auto-assigned URLs, e.g. `https://marketpulse-web.vercel.app` and `https://marketpulse-api.vercel.app`.
- Set `NEXT_PUBLIC_API_URL` in the **web project** to the API URL.
- Buy your custom domain (e.g. `marketpulse.app`), point it to the web project. Optionally use `api.marketpulse.app` for the API project.

---

## 2. Production environment variables

Set these in **Vercel → Project → Settings → Environment Variables**. Each variable must be set on both projects unless marked.

### Required on both projects
| Var | Value source |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role (API ONLY) |
| `DATABASE_URL` | Supabase pooled Postgres URL |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
| `QSTASH_TOKEN` | Upstash QStash token |
| `QSTASH_CURRENT_SIGNING_KEY` | API ONLY |
| `QSTASH_NEXT_SIGNING_KEY` | API ONLY |
| `FINNHUB_API_KEY` | API ONLY |
| `GNEWS_API_KEY` | API ONLY |
| `NEWSAPI_KEY` | API ONLY |
| `MARKETAUX_API_KEY` | API ONLY |
| `FRED_API_KEY` | API ONLY |
| `ANTHROPIC_API_KEY` | API ONLY |
| `GROQ_API_KEY` | API ONLY (fallback) |
| `BROKER_ENCRYPTION_KEY` | API ONLY — value from local `.env`, do NOT regenerate |
| `INTERNAL_JOB_KEY` | API ONLY — value from local `.env` |
| `NEXT_PUBLIC_API_URL` | Web ONLY — set to the API project's URL |
| `NEXT_PUBLIC_APP_URL` | Both — set to the web project's URL |

### Optional (skip if not used at launch)
- `ZERODHA_API_KEY`, `ZERODHA_API_SECRET`, `UPSTOX_API_KEY`, `UPSTOX_API_SECRET`, `ANGELONE_API_KEY` — only if those broker integrations are live
- `RESEND_API_KEY` — for email
- `TELEGRAM_BOT_TOKEN`, `DISCORD_WEBHOOK_URL` — post-launch
- `NODE_ENV=production` — Vercel sets this automatically

---

## 3. Supabase — production cleanup

In the Supabase dashboard:

1. **Authentication → URL Configuration**
   - Site URL: `https://marketpulse.app` (or your domain)
   - Redirect URLs: add `https://marketpulse.app/auth/callback`, `http://localhost:3000/auth/callback`

2. **Authentication → Email Templates** — customise the confirmation/reset emails

3. **Database → Backups** — verify daily backup is enabled (free tier includes one)

4. **Run RLS audit** in SQL editor:
   ```sql
   SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
   ```
   Every user-scoped table must show `rowsecurity = true`. (Already verified locally — see `packages/db/src/scripts/verify-migration.ts`.)

---

## 4. QStash — schedule the workers

After deploying the API project, register these schedules in **Upstash → QStash → Schedules**.

| Cron | Destination | Body | Purpose |
|---|---|---|---|
| `*/10 * * * *` | `https://API_URL/jobs/ingest-gdelt` | `{}` | Pull events from GDELT every 10 min |
| `*/30 * * * *` | `https://API_URL/jobs/backfill-insights` | `{}` | Generate AI insights for new events every 30 min |
| `*/30 * * * *` | `https://API_URL/jobs/sync-holdings` | `{}` | Refresh broker holdings caches every 30 min |
| `*/15 * * * *` | `https://API_URL/jobs/resolve-outcomes` | `{}` | Resolve due outcomes + recompute calibration buckets |
| `*/10 * * * *` | `https://API_URL/jobs/ingest-news` | `{}` | Pull NewsAPI/GNews/Marketaux every 10 min |
| `*/10 * * * *` | `https://API_URL/jobs/ingest-india-feeds` | `{}` | Pull NSE/BSE/SEBI/RBI RSS every 10 min |
| `*/5 * * * *` | `https://API_URL/jobs/evaluate-alerts` | `{}` | Fan out new insights to watchlist subscribers (push, email, telegram) |
| `*/15 * * * *` | `https://API_URL/jobs/ingest-tier3` | `{}` | Pull Reddit + ForexFactory calendar (Tier 3/4 sources) |

QStash signs the requests with `QSTASH_CURRENT_SIGNING_KEY`; the API verifies before running.

For one-off manual triggers from your laptop:
```bash
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/ingest-gdelt/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/backfill-insights/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/sync-holdings/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/resolve-outcomes/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/ingest-news/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/ingest-india-feeds/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/evaluate-alerts/manual
curl -X POST -H "x-internal-key: $INTERNAL_JOB_KEY" https://API_URL/jobs/ingest-tier3/manual
```

---

## 5. Realtime worker (optional for v1)

`apps/realtime` is a Bun WebSocket server that pushes price ticks to the browser.
For launch it's nice-to-have, not required (the dashboard works without it).

If you want it live:
- Deploy to **Render Free** as a Web Service from `apps/realtime`
- Build command: `bun install`
- Start command: `bun src/index.ts`
- Set `NEXT_PUBLIC_REALTIME_URL` on the web project to the Render URL

---

## 6. Domain & DNS

1. Buy domain from Namecheap / Porkbun (~₹900/year for `.app`)
2. In Vercel → Project → Settings → Domains, add `marketpulse.app` (and optionally `www.`)
3. Vercel gives you DNS records to set at the registrar
4. After propagation (usually <5 min), HTTPS is automatic

---

## 7. Pre-launch smoke test

From an incognito browser, hit your production URL and walk through:

1. Sign up with a fresh email → check Supabase Auth shows the user
2. Complete onboarding (4 steps) → check `users.ui_mode` and `users.region_focus` in Supabase
3. Land on dashboard → see real GDELT events with insights
4. Toggle Learn ↔ Expert → content reflows, persists across reload
5. Click an event headline → `/event/[id]` loads
6. Click an asset chip → `/asset/[symbol]` loads with insights timeline
7. Visit `/methodology`, `/terms`, `/privacy` — all render
8. Visit `/settings/broker` — broker cards render (Connect button will fail without platform keys; that's fine for v1 if you're not advertising broker yet)

If all pass → 🚀 soft launch to 20 friends.

---

## 8. Post-launch monitoring

Free tier checklist:
- **Sentry** — `apps/web` + `apps/api`. Free tier covers MVP traffic.
- **PostHog** or **Plausible** — analytics, free tier.
- **UptimeRobot** — pings `/health` on the API every 5 min, alerts on outage.

Add these in week 2 — no hard blocker for launch.
