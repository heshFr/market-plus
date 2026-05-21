// Local dev server: serves the Hono app on port 3001 using @hono/node-server.
// Vercel uses api/index.ts as the function entry; this file is for `pnpm dev`.
import { serve } from "@hono/node-server";
import app from "./index.js";

const port = Number(process.env.PORT ?? 3001);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`MarketPulse API listening on http://localhost:${info.port}`);
});
