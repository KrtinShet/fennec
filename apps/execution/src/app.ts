import { Hono } from "hono";
import { cors } from "hono/cors";
import { daemonEventRoutes } from "./routes/daemon-event";
import { getDb } from "./lib/db";

export function createApp() {
  const app = new Hono().basePath("/api");

  // ─── CORS ────────────────────────────────────────────────────────────────
  app.use(
    "*",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "X-Daemon-Token",
        "Authorization",
        "X-Trace-Id",
      ],
    }),
  );

  // ─── Health Check (Public) ──────────────────────────────────────────────
  app.get("/health", async (c) => {
    const dependencies: Record<
      string,
      { status: string; latencyMs?: number; error?: string }
    > = {};

    const checks = [
      {
        name: "gateway",
        url: process.env.GATEWAY_URL ?? "http://localhost:8890",
      },
      {
        name: "worker",
        url: process.env.WORKER_URL ?? "http://localhost:8892",
      },
    ];

    await Promise.all(
      checks.map(async ({ name, url }) => {
        const start = Date.now();
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 2000);
          const res = await fetch(`${url}/health`, {
            signal: controller.signal,
          });
          clearTimeout(timeout);
          dependencies[name] = {
            status: res.ok ? "ok" : "unhealthy",
            latencyMs: Date.now() - start,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Unknown error";
          console.warn(`[health] Dependency ${name} unhealthy: ${msg}`);
          dependencies[name] = {
            status: "unhealthy",
            latencyMs: Date.now() - start,
            error: msg,
          };
        }
      }),
    );

    return c.json({
      service: "execution-engine",
      status: "ok",
      uptime: process.uptime(),
      version: "0.1.0",
      dependencies,
    });
  });

  // ─── Readiness Check (Public) ──────────────────────────────────────────
  app.get("/ready", async (c) => {
    try {
      const db = getDb();
      const start = Date.now();
      await db.execute("SELECT 1");
      const latencyMs = Date.now() - start;
      return c.json({
        status: "ok",
        dependencies: {
          database: { status: "ok", latencyMs },
        },
      });
    } catch {
      return c.json(
        {
          status: "error",
          dependencies: {
            database: { status: "error" },
          },
        },
        503,
      );
    }
  });

  // ─── Daemon Event Route (Daemon Token Auth, no user session) ────────────
  // Mounted before any auth middleware — same pattern as original API server
  app.route("/", daemonEventRoutes);

  return app;
}
