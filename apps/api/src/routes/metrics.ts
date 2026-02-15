import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getMetrics } from "../services/metrics";

const metricsRoutes = new Hono<AuthEnv>();

// Public — Prometheus scrape target
metricsRoutes.get("/metrics", (c) => {
  const metrics = getMetrics();
  return c.text(metrics.formatPrometheus(), 200, {
    "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
  });
});

export { metricsRoutes };
