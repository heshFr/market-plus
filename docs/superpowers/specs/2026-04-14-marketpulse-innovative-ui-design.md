# MarketPulse — Innovative UI Design Spec

> Real-time global markets dashboard with adaptive 3D command center, cinematic zoom-through navigation, and breathing bento editorial layout.

---

## 1. Two-Layer Visual Architecture

The app is split into two distinct visual layers connected by a zoom-through animation:

### Globe Layer (3D Command Center)
- Full-viewport Three.js globe rendered with React Three Fiber
- Market exchange dots glow based on open/closed status and performance
- User can rotate/drag the globe freely; it auto-rotates slowly by default
- On load, camera performs a slow dolly-in from space
- Connection arcs (Three.js CatmullRom curves) draw between correlated markets
- Bloom post-processing on market dots via instanced meshes
- Custom dark shader for earth surface with faint country outlines
- This is the default view for logged-in users at `/`

### Dashboard Layer (Breathing Bento Editorial)
- Standard Next.js app shell: collapsible sidebar, header with ticker ribbon, bento widget grid
- Frosted-glass cards with `backdrop-filter: blur(12px)`, generous padding (16-20px), 12px rounded corners
- 12-column `react-grid-layout` grid with 16px gaps, draggable and resizable cards
- Cards lift on hover (translateY -2px, shadow deepens), settings/close buttons appear on hover only
- Floating mini-globe button in corner to zoom back out to globe view
- Sidebar navigation: Dashboard, News, Insights, Alerts, Portfolio, Settings
- Content inside cards scrolls smoothly rather than shrinking text on overflow

### Zoom-Through Transition
- Click a market dot on the globe to trigger
- **Screen-space mapping**: The globe-click 3D position is projected to 2D viewport coordinates via Three.js `Vector3.project()`. The stagger origin for Framer Motion card animations is based on that projected 2D point — not window center.
- Camera rushes toward the dot (~800ms Three.js camera tween)
- Globe opacity fades to 0 simultaneously
- Next.js route changes to `/(app)/dashboard`
- Bento cards animate in from the projected click position using Framer Motion `staggerChildren` (scale 0.8→1.0 with opacity, cards nearest the click point animate first)
- Back navigation reverses: cards shrink toward center, globe fades back in, camera pulls out
- This is a client-side animation during route transition, not a separate route
- **Degenerate cases**: Clicking empty globe space rotates the globe (no zoom). The dashboard layer never zooms back to globe unless the mini-globe button is explicitly clicked or `Escape` is pressed.

---

## 2. Adaptive Intensity System

The UI's visual intensity is driven by a real-time "market energy" score computed from actual data.

### Inputs
- VIX index level
- Aggregate volume vs. average
- Number of assets moving >2% in user's watchlist
- Breaking news frequency
- Alert trigger rate

### Intensity Calculation
Weighted average normalized to 0.0–1.0:
- VIX level: 30% weight (14 = 0.0, 40+ = 1.0, linear scale)
- Watchlist movers >2%: 25% weight (0 = 0.0, 5+ = 1.0)
- Volume vs. average: 20% weight (1x = 0.0, 3x+ = 1.0)
- Breaking news frequency: 15% weight (0/hr = 0.0, 10+/hr = 1.0)
- Alert trigger rate: 10% weight (0/hr = 0.0, 5+/hr = 1.0)

### Output
An `intensity` value from 0.0 (dead calm) to 1.0 (maximum chaos).

### What Changes with Intensity

| Element | Low (0.0-0.3) | Medium (0.4-0.6) | High (0.7-1.0) |
|---|---|---|---|
| Globe glow | Subtle, cool blue | Brighter, radius expands | Intense, warm amber/red bleed |
| Orbit rings | Hidden | Fade in, thin | Bright, multiple rings |
| Particles | Few, slow | More, faster | Dense, rapid |
| Scan lines | None | None | Subtle scan lines appear |
| Grid plane | None | Faint hint | Visible perspective grid |
| Color temperature | Cool blue accent | Shifting toward amber | Warm amber/red |
| Card borders | Faint 1px border | Border glow increases | Pronounced glow, faint pulse |
| Card shadows | Subtle | Deeper | Deep with color bleed |
| Ticker ribbon speed | Normal | Faster | Rapid |
| Price flash animations | Subtle | Moderate | Pronounced |
| Background noise texture | Low opacity | Medium | Higher opacity |
| Globe rotation | Slow | Moderate | Faster |

### Smoothing
- Intensity changes interpolated over ~3 seconds (never jumps, breathes)
- User override in settings: cap intensity at a chosen level (permanent calm or permanent drama). Stored per-user in Supabase `user_preferences.notification_preferences` JSON (as `intensityCap: number | null`).

### Intensity UX Hints
- When intensity crosses a threshold boundary (0.3 or 0.7), a tiny glowing pulse animates on the mini-globe button to signal the shift
- First-time users see a one-time onboarding badge: "UI adapts to market energy" with a dismiss button
- **"Disco off" quick-mute**: A toggle icon in the header that instantly caps intensity to 0.3 and disables particle/scan-line effects. For accessibility and user preference.

### Performance Caps
- At intensity 1.0: max 500 particles, glow passes capped at 150ms/frame budget
- If frame rate drops below 30fps for 3+ seconds, intensity effects auto-reduce one tier
- `prefers-reduced-motion` media query disables all particle, scan-line, and pulse effects regardless of intensity level. User can also toggle this in settings.

---

## 3. Card & Typography Design

### Card Anatomy
- Frosted-glass container: semi-transparent background + `backdrop-filter: blur(12px)`
- 1px border that picks up adaptive intensity color
- 12px rounded corners
- Title bar: widget name, compact/expanded toggle, settings gear (hover-only), close button (hover-only)
- **Compact vs. expanded**: Each card supports a summary view (compact) and a detailed view (expanded), toggled via a small icon in the title bar. Compact shows key metrics only; expanded shows the full widget content.
- Generous internal padding: 16-20px

### Layout Persistence
- Layouts are stored per-user in Supabase `dashboard_layouts` table (not per-route — one active layout at a time)
- Each layout template (Day Trader, Crypto Focus, etc.) provides a default widget arrangement. Users can customize from a template, and their override is saved as a separate layout entry.
- **Grid constraints**: 12-column grid. Minimum card size: 2 columns x 2 rows. Maximum: 12 columns x 8 rows. Cards snap to grid cells — no arbitrary sub-pixel positioning.

### Typography
- **UI text**: Inter (300-900 weights)
- **Financial numbers**: JetBrains Mono with `font-variant-numeric: tabular-nums` and `letter-spacing: -0.02em`
- Large numbers use animated counter (digits roll up/down on change)
- Price changes flash green/red briefly on update (0.6s ease-out animation)

### Loading States
- Every widget has a shimmer skeleton matching its content shape
- No layout shift when data loads
- Shimmer: linear gradient animation across card-colored bands

---

## 4. Innovative Components

### 3D Globe
- React Three Fiber with custom earth shader (dark with faint country outlines)
- Market dots: instanced meshes with bloom post-processing
- **Timezone-aware dot pulsing**: Exchanges pulse slightly brighter during their local trading hours (subtle visual cue for which markets are active right now)
- Connection arcs: CatmullRom curves between correlated markets
- Auto-rotate with user grab-to-spin override
- Camera dolly-in on initial load
- **Focus region buttons**: "Focus US", "Focus APAC", "Focus Europe" buttons that re-center the camera on a region with a gentle zoom animation

### Market Heatmap
- D3.js treemap, rectangle size = market cap, color = performance (red-to-green gradient)
- Hover: tooltip with sparkline
- Click: drill into asset detail page
- Animated transitions when switching sectors/asset types
- Rectangles pulse subtly at high intensity levels

### Sentiment Arc Gauge
- SVG arc from 0-180 degrees
- Gradient-colored arc: red → yellow → green
- Needle animates smoothly on update
- Glow halo at high intensity levels

### Ticker Ribbon
- Horizontal infinite-scroll marquee at top of dashboard
- Major indices + top movers with real-time prices and change %
- Items flash on price update
- Scroll speed tied to adaptive intensity
- Click any ticker to navigate to asset detail

### Command Palette
- `Cmd+K` / `Ctrl+K` opens `cmdk`-powered search overlay
- Frosted-glass backdrop
- Search across: assets, news, pages, actions
- **Contextual actions**: "Alerts: create price alert", "News: refresh", "Layout: apply template...", "Widget: add watchlist"
- **Recently used widgets**: "Open Movers widget", "Open Portfolio view" etc. appear in recent section
- Full keyboard navigation
- Recent searches remembered

### Candlestick Chart
- TradingView Lightweight Charts with dark theme
- Timeframe selector (1m, 5m, 15m, 1h, 4h, 1d, 1w, 1M)
- Volume overlay
- Crosshair with price/time tooltip

---

## 5. Data Flow & Real-Time Architecture

### Market Data Sources
| Asset Type | Primary Source | Fallback Source | Method |
|---|---|---|---|
| Stocks/Forex | Finnhub | Yahoo Finance | WebSocket (primary), REST (fallback) |
| Crypto | CoinGecko | Finnhub | REST polling |
| Historical candles | Twelve Data | — | REST |

Each source has a normalizer that outputs a unified `AssetTick` shape.

### Real-Time Server (Bun on Render)
- Connects to upstream WebSockets (Finnhub), polls REST APIs on intervals
- Normalizes all incoming data to unified format
- Fans out to clients via SSE (price streams) and WebSocket (notifications/alerts)
- Caches latest ticks in Upstash Redis

### Frontend Connection
- SSE connection for price streams (only symbols in current view)
- **Subscription model**: Client sends its symbol list on connect and on route change. The server filters ticks per-connection — it does not broadcast all ticks to all clients. When the user navigates to a new view, the client sends an updated symbol set and the server adjusts the filter.
- Separate WebSocket for push notifications and alert triggers
- Hooks (`useSSEStream`, `useWebSocket`) manage connections with auto-reconnect
- Zustand store holds latest prices — components subscribe to individual symbols for minimal re-renders

### AI Pipeline
- Background jobs fetch news every 5 minutes
- News sent to Claude API for sentiment analysis and impact scoring
- Results cached in Redis and persisted to Supabase
- Morning briefing and market close summary generated on schedule via QStash cron
- **Retention policy**: Raw news articles and sentiment scores retained for 90 days. AI-generated summaries (morning briefings, sector reports) retained for 1 year. Expired records soft-deleted, purged on weekly cron.

### Fallback Simulation
- When API keys are missing or rate-limited, the real-time server generates realistic price ticks (random walk with drift, bounded by realistic daily ranges)
- News simulation pulls from a seed corpus
- UI shows a subtle "simulated" badge — never silently fake

### Auth
- Supabase Auth: email/password + OAuth (Google, GitHub)
- JWT tokens passed to API via tRPC headers
- Server validates with Supabase service role key

---

## 6. Data Accuracy & Reliability

This is the backbone of the app. No compromises.

### Source Priority Chain
- Each asset type has primary + fallback source
- If primary goes silent for >30 seconds, auto-switch to fallback and log the event

### Stale Data Detection
- Every tick carries a `timestamp` from the source
- Price older than 60 seconds (during market hours for actively traded assets): yellow "stale" indicator + clock icon
- Price older than 5 minutes: grayed out with "delayed" label + warning icon
- No silent staleness — user always knows if data is fresh
- **Accessibility**: Stale/delayed states always use icon + text label in addition to color changes, so they are never communicated by color alone

### Heartbeat Monitoring
- Real-time server sends heartbeat to each SSE/WebSocket client every 10 seconds
- Frontend: 3 missed heartbeats → connection warning banner + reconnect trigger
- Server monitors upstream source connections, logs disconnects

### Price Validation
- Incoming ticks sanity-checked before broadcast
- >20% deviation from last known price in single tick: flagged and held for one additional tick to confirm
- Prevents flash-crash glitches or bad API data from reaching UI
- Flagged ticks logged for review

### Sequence Ordering
- Ticks carry source timestamps
- Out-of-order tick (older timestamp than current): discarded
- Store always holds latest-by-timestamp, not latest-by-arrival

### Connection State UI
- Persistent small indicator in header showing connection health
- Green dot: live
- Yellow: degraded (fallback source or reconnecting)
- Red: disconnected
- Tooltip shows which sources are active

### No Silent Failures
- Every data path (SSE, WebSocket, API polling, AI analysis) has explicit error handling surfaced to the user
- Failed news fetch → "Unable to fetch news" in widget (never shows stale news as current)
- Failed price stream → stale indicator + reconnect attempt

---

## 7. Tech Stack

Unchanged from the existing plan:

- **Monorepo**: Turborepo + pnpm workspaces
- **Frontend**: Next.js 15, React 19, Tailwind CSS 4, shadcn/ui, Framer Motion
- **3D**: React Three Fiber, Three.js, @react-three/drei (bloom, controls)
- **Charts**: TradingView Lightweight Charts, D3.js (heatmap treemap)
- **State**: Zustand (realtime prices, dashboard, notifications, theme), TanStack Query (server state)
- **API**: Hono.js on Vercel Edge Functions, tRPC
- **Real-time**: Bun server on Render (SSE + WebSocket + background jobs)
- **Database**: Supabase (PostgreSQL + Auth), Drizzle ORM
- **Cache/Queue**: Upstash Redis + QStash
- **AI**: Claude API (Anthropic SDK) for news sentiment/impact analysis
- **Notifications**: Resend (email), Web Push API, Telegram Bot, Discord Webhooks
- **Search**: cmdk

---

## 8. Feature Set

Full feature set from the existing plan, built in stages:

### Stage 1 — Foundation & Working Features
All 32 tasks from the implementation plan executed with clean functional UI. Every feature works end-to-end with real data connections.

### Stage 2 — Innovative UI Polish
Layer on the innovative elements:
- 3D globe with zoom-through transitions
- Adaptive intensity system
- Breathing bento card animations
- Micro-interactions (hover lifts, animated counters, price flashes)
- Skeleton loaders, page transitions
- Command palette refinement
- Landing page cinematic hero

### Complete Feature List
- 3D interactive globe with market dots and status
- Zoom-through navigation between globe and dashboard
- Adaptive intensity system (data-driven UI energy)
- Customizable widget grid (drag, resize, save layouts)
- Watchlist with live prices and sparklines
- Candlestick charts with timeframe selection
- Market heatmap (D3 treemap by sector/market cap)
- Sentiment arc gauge
- News feed with AI sentiment badges
- AI insights (morning briefing, impact reports, sector analysis)
- Alert rule builder (visual condition blocks, AND/OR grouping, multi-channel)
- Portfolio tracker (holdings, P&L, allocation charts, what-if simulator)
- Market ticker ribbon
- Command palette (Cmd+K search)
- Notification panel (slide-out, grouped, read/unread)
- Onboarding flow (interests → watchlist → layout → theme/intensity preview → notifications)
- Auth (email/password + OAuth)
- Settings (notifications, theme, timezone, layout management)
- Landing page with cinematic hero
- Asset detail page (chart, news, sentiment, stats)
- Layout templates (Day Trader, Swing Trader, Crypto Focus, Global Overview, News Junkie)

---

## 9. Design System

### Colors (Dark Theme — Default)
- Background: `#0a0a0f`
- Card: `#12121a`
- Border: `#1e1e2e`
- Foreground: `#f0f0f5`
- Muted: `#8888a0`
- Accent (calm): `#3b82f6` (blue)
- Accent (volatile): blends toward `#f59e0b` (amber) and `#ef4444` (red)
- Bullish: `#22c55e`
- Bearish: `#ef4444`
- Neutral sentiment: `#f59e0b`
- Glass: `rgba(255,255,255,0.03)` with `backdrop-filter: blur(12px)`

### Colors (Light Theme)
- Background: `#fafafa`
- Card: `#ffffff`
- Border: `#e5e5e5`
- Foreground: `#0a0a0f`

### Spacing
- Card gaps: 16px
- Card padding: 16-20px
- Border radius: 12px (cards), 8px (buttons/inputs), 6px (small elements)

### Shadows
- Base: `0 1px 2px rgba(0,0,0,0.3)`
- Elevated: `0 4px 12px rgba(0,0,0,0.4)`
- Glow (accent): `0 0 20px rgba(59,130,246,0.3)` — scales with intensity

### Motion
- Card hover: 150ms ease-out
- Price flash: 600ms ease-out
- Zoom-through: 800ms ease-in-out
- Intensity transitions: 3000ms linear interpolation
- Skeleton shimmer: 1500ms ease-in-out infinite
- Ticker scroll: variable speed (30s base, scales with intensity)

---

## 10. Accessibility

- **`prefers-reduced-motion`**: When detected (OS-level or app setting toggle), all particle effects, scan lines, pulse animations, zoom-through camera tweens, and intensity visual changes are disabled. Cards still function, transitions become instant fades.
- **Color is never the sole indicator**: All status changes (stale data, connection state, bullish/bearish) use icon + text label alongside color.
- **Keyboard navigation**: Full keyboard support for all interactive elements. Tab order follows visual layout. Command palette is the primary keyboard-first navigation tool.
- **Focus indicators**: Visible focus rings on all interactive elements, styled to match the design system (accent color glow).
- **Screen reader support**: All widgets have `aria-label` descriptions. Live price updates use `aria-live="polite"` regions. Connection status announcements use `aria-live="assertive"`.
