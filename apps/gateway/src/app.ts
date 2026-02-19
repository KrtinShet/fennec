import { Hono } from "hono";
import { executeRoute } from "./routes/execute";
import { healthRoute, readyRoute } from "./routes/health";

export function createApp() {
  const app = new Hono();

  // ─── Health & Readiness (Public) ────────────────────────────────────
  app.get("/health", healthRoute);
  app.get("/ready", readyRoute);

  // ─── Execution (Gateway-Token Auth) ────────────────────────────────
  app.post("/execute", executeRoute);

  return app;
}
