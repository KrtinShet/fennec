import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { handleError } from "./middleware/error-handler";
import { authMiddleware, type AuthEnv } from "./middleware/auth";
import { createAuth } from "@fennec/auth";
import { getDb } from "./lib/db";
import workspaceRoutes from "./routes/workspace";
import projectRoutes from "./routes/project";
import repositoryRoutes from "./routes/repository";
import { taskRoutes } from "./routes/task";
import sprintRoutes from "./routes/sprint";
import threadRoutes from "./routes/thread";
import { flowRoutes } from "./routes/flow";
import activityRoutes from "./routes/activity";
import { costRoutes } from "./routes/cost";
import { dashboardRoutes } from "./routes/dashboard";
import { daemonEventRoutes } from "./routes/daemon-event";
import sandboxRoutes from "./routes/sandbox";
import { threadQueueRoutes } from "./routes/thread-queue";
import { getQueueProcessor } from "./services/queue";
import { getTurnProcessor } from "./services/turn-processor";
import { startCleanupSchedule } from "./services/sandbox-manager";
import { getRealtimeHandler, getChannelManager } from "./lib/realtime";

const app = new Hono<AuthEnv>().basePath("/api");

// ─── CORS ────────────────────────────────────────────────────────────────
app.use(
  "*",
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Daemon-Token"],
  }),
);

// ─── Error Handler ──────────────────────────────────────────────────────
app.onError(handleError);

// ─── Health Check (Public) ──────────────────────────────────────────────
app.get("/health", (c) => {
  return c.json({ status: "ok" });
});

// ─── Better Auth Routes (Public) ────────────────────────────────────────
app.on(["POST", "GET"], "/auth/**", (c) => {
  const auth = createAuth(getDb());
  return auth.handler(c.req.raw);
});

// ─── WebSocket Health Check (Public) ────────────────────────────────────
app.get("/ws/health", (c) => {
  const cm = getChannelManager();
  return c.json({
    connections: cm.getConnectionCount(),
    channels: cm.getChannels(),
  });
});

// ─── WebSocket 426 catch-all (Public) ───────────────────────────────────
// Non-WebSocket requests to /ws/* get 426 Upgrade Required.
// Actual WS upgrades are handled via the Node.js `upgrade` event, not Hono.
app.all("/ws/*", (c) => {
  return c.text("Upgrade Required", 426);
});

// ─── Daemon Event Route (Daemon Token Auth, no user session) ────────────
app.route("/", daemonEventRoutes);

// ─── Auth Middleware ────────────────────────────────────────────────────
app.use("*", authMiddleware);

// ─── Mount Domain Routers (Protected) ───────────────────────────────────
app.route("/", workspaceRoutes);
app.route("/", projectRoutes);
app.route("/", repositoryRoutes);
app.route("/", taskRoutes);
app.route("/", sprintRoutes);
app.route("/", threadRoutes);
app.route("/", sandboxRoutes);
app.route("/", flowRoutes);
app.route("/", activityRoutes);
app.route("/", costRoutes);
app.route("/", dashboardRoutes);
app.route("/", threadQueueRoutes);

const server = serve(
  {
    fetch: app.fetch,
    port: 3001,
  },
  (info) => {
    console.log(`API server running on http://localhost:${info.port}`);

    // ─── WebSocket ────────────────────────────────────────────────
    const rt = getRealtimeHandler();
    rt.injectWebSocket(server);
    rt.channelManager.startHeartbeat();
    rt.channelManager.startIdleCleanup();
    console.log("WebSocket server ready on /api/ws/*");

    // Start the thread queue processor (async task execution)
    const processor = getQueueProcessor(getDb());
    processor.start();

    // Start the turn processor (real-time chat)
    const turnProcessor = getTurnProcessor(getDb());
    turnProcessor.start();

    // Start sandbox cleanup schedule
    startCleanupSchedule(getDb());
  },
);
