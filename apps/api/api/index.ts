// Vercel Function entrypoint that wraps the Hono app.
// The Hono `fetch` handler is web-standard, so Vercel's Edge/Node runtime can call it directly.
import app from "../src/index.js";

export const config = { runtime: "nodejs" };

export default async function handler(request: Request): Promise<Response> {
  return app.fetch(request);
}
