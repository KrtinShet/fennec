import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { getMetrics } from "../services/metrics";
import { handleError } from "../middleware/error-handler";

const adminRoutes = new Hono<AuthEnv>();

adminRoutes.get("/admin/health", async (c) => {
  try {
    const db = getDb();
    const metrics = getMetrics();

    // DB connectivity check
    let dbStatus: "ok" | "error" = "ok";
    let dbLatencyMs = 0;
    try {
      const start = Date.now();
      await db.execute("SELECT 1");
      dbLatencyMs = Date.now() - start;
    } catch {
      dbStatus = "error";
    }

    const summary = metrics.getSummary();

    return c.json({
      data: {
        status: dbStatus === "ok" ? "healthy" : "degraded",
        uptime: process.uptime(),
        database: { status: dbStatus, latencyMs: dbLatencyMs },
        metrics: summary,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { adminRoutes };
