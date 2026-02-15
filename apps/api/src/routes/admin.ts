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

// GET /admin/dashboard — aggregated metrics for admin UI
adminRoutes.get("/admin/dashboard", async (c) => {
  try {
    const db = getDb();
    const metrics = getMetrics();
    const summary = metrics.getSummary();

    // DB health probe
    let dbLatencyMs = 0;
    let dbStatus: "ok" | "error" = "ok";
    try {
      const start = Date.now();
      await db.execute("SELECT 1");
      dbLatencyMs = Date.now() - start;
    } catch {
      dbStatus = "error";
    }

    const mem = process.memoryUsage();

    return c.json({
      data: {
        system: {
          uptime: process.uptime(),
          memoryMb: {
            rss: Math.round(mem.rss / 1024 / 1024),
            heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
            heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
          },
          nodeVersion: process.version,
        },
        database: { status: dbStatus, latencyMs: dbLatencyMs },
        api: {
          totalRequests:
            (summary.fennec_api_requests_total as { value?: number })?.value ??
            0,
          totalErrors:
            (summary.fennec_api_errors_total as { value?: number })?.value ?? 0,
          activeRequests:
            (summary.fennec_api_active_requests as { value?: number })?.value ??
            0,
          requestDuration: summary.fennec_api_request_duration_seconds ?? null,
        },
        metrics: summary,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { adminRoutes };
