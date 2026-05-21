import { Hono } from "hono";
import { cors } from "hono/cors";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "./trpc/router.js";
import { createContext } from "./trpc/init.js";
import { jobs } from "./jobs/index.js";

const app = new Hono();

app.use("*", cors({
  origin: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],
  credentials: true,
}));

app.use("/trpc/*", trpcServer({
  router: appRouter,
  createContext: (_opts, c) => createContext({ req: c.req.raw }),
}));

app.route("/jobs", jobs);

app.get("/health", (c) => c.json({ status: "ok", timestamp: Date.now() }));

export default app;
