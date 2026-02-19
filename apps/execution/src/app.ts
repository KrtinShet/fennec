import { Hono } from "hono";
import { cors } from "hono/cors";
import { daemonEventRoutes } from "./routes/daemon-event";

export function createApp() {
  const app = new Hono().basePath("/api");

  // ─── CORS ────────────────────────────────────────────────────────────────
  app.use(
    "*",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "X-Daemon-Token", "Authorization"],
    }),
  );

  // ─── Health Check (Public) ──────────────────────────────────────────────
  app.get("/health", (c) => {
    return c.json({
      service: "execution-engine",
      status: "ok",
      uptime: process.uptime(),
      version: "0.1.0",
    });
  });

  // ─── Daemon Event Route (Daemon Token Auth, no user session) ────────────
  // Mounted before any auth middleware — same pattern as original API server
  app.route("/", daemonEventRoutes);

  return app;
}
