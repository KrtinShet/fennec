import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import type { AuthEventType } from "@fennec/types";
import { getDb } from "../lib/db";
import { getMetrics } from "../services/metrics";
import { queryAuditLog } from "../lib/auth-audit";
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

// GET /health/runtimes — health status for all registered agent runtimes
adminRoutes.get("/health/runtimes", async (c) => {
  try {
    // Import lazily to avoid circular deps at module load
    const { createDefaultRegistry } = await import("@fennec/daemon/registry");
    const registry = createDefaultRegistry();
    await registry.runHealthChecks();
    const statuses = registry.getHealthStatuses();

    return c.json({
      data: statuses.map((s) => ({
        agentType: s.agentType,
        healthy: s.healthy,
        latencyMs: s.latencyMs,
        lastChecked: s.lastChecked.toISOString(),
        consecutiveFailures: s.consecutiveFailures,
        error: s.error ?? null,
      })),
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

/**
 * GET /admin/audit-log — Query auth audit events with filtering.
 * Query params: actorId, eventType, workspaceId, from, to, limit, offset
 */
adminRoutes.get("/admin/audit-log", async (c) => {
  try {
    const result = queryAuditLog({
      actorId: c.req.query("actorId"),
      eventType: c.req.query("eventType") as AuthEventType | undefined,
      workspaceId: c.req.query("workspaceId"),
      from: c.req.query("from"),
      to: c.req.query("to"),
      limit: c.req.query("limit") ? Number(c.req.query("limit")) : undefined,
      offset: c.req.query("offset") ? Number(c.req.query("offset")) : undefined,
    });

    return c.json({ data: result.data, total: result.total });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { adminRoutes };
