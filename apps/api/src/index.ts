import { initTelemetry } from "./lib/telemetry";

// Initialize OpenTelemetry before other imports to ensure auto-instrumentation
initTelemetry();

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { handleError } from "./middleware/error-handler";
import { requestMetrics } from "./middleware/request-metrics";
import { traceMiddleware } from "./middleware/trace";
import { telemetryMiddleware } from "./middleware/telemetry";
import { authMiddleware, type AuthEnv } from "./middleware/auth";
import { createAuth } from "@fennec/auth";
import { getDb } from "./lib/db";
import { initSentry } from "./lib/sentry";

// Initialize Sentry early (no-op if SENTRY_DSN is not set)
initSentry();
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
import environmentRoutes from "./routes/environment";
import credentialRoutes from "./routes/credentials";
import mcpConfigRoutes from "./routes/mcp-config";
import setupScriptRoutes from "./routes/setup-script";
import { githubWebhookRoutes } from "./routes/github-webhook";
import { telegramWebhookRoutes } from "./routes/telegram-webhook";
import { metricsRoutes } from "./routes/metrics";
import { adminRoutes } from "./routes/admin";
import { onboardingRoutes } from "./routes/onboarding";
import automationRoutes from "./routes/automation";
import { budgetRoutes } from "./routes/budget";
import { usageRoutes } from "./routes/usage";
import { githubReposRouter } from "./routes/github-repos";
import { billingRoutes, billingWebhookRoutes } from "./routes/billing";
import { cliRoutes } from "./routes/cli";
import cliAuthRoutes from "./routes/cli-auth";
import { cliTokenRoutes } from "./routes/cli-tokens";
import authRefreshRoutes from "./routes/auth-refresh";
import settingsRoutes from "./routes/settings";
import { harnessRoutes } from "./routes/harnesses";
import { skillRoutes } from "./routes/skills";
import { knowledgeRoutes } from "./routes/knowledge";
import { integrationRoutes } from "./routes/integrations";
import { webhookFlowRoutes } from "./routes/webhook-flow";
import { personaRoutes } from "./routes/personas";
import { templateRoutes } from "./routes/templates";
import executionContextRoutes from "./routes/execution-context";
import conversationRoutes from "./routes/conversation";
import { tokenIntrospectRoutes } from "./routes/token-introspect";
import { getQueueProcessor } from "./services/queue";
import { getTurnProcessor } from "./services/turn-processor";
import {
  startCleanupSchedule,
  initSandboxEventListeners,
} from "./services/sandbox-manager";
import { getRealtimeHandler, getChannelManager } from "./lib/realtime";
import { initEventBus } from "./lib/event-bus";
import { initWsInvalidation } from "./lib/ws-invalidation";

const app = new Hono<AuthEnv>().basePath("/api");

// ─── CORS ────────────────────────────────────────────────────────────────
function parseCorsOrigin(envValue?: string): string | string[] {
  const value = envValue || "http://localhost:8888";
  if (value.includes(",")) {
    return value.split(",").map((s) => s.trim());
  }
  return value;
}

app.use(
  "*",
  cors({
    origin: parseCorsOrigin(process.env.CORS_ORIGIN),
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "X-Daemon-Token",
      "X-Trace-Id",
    ],
  }),
);

// ─── Trace ID ────────────────────────────────────────────────────────
app.use("*", traceMiddleware);

// ─── OTel Request Tracing ──────────────────────────────────────────────
app.use("*", telemetryMiddleware);

// ─── Request Metrics ──────────────────────────────────────────────────
app.use("*", requestMetrics);

// ─── Error Handler ──────────────────────────────────────────────────────
app.onError(handleError);

// ─── Health Check (Public) ──────────────────────────────────────────────
app.get("/health", async (c) => {
  const dependencies: Record<
    string,
    { status: string; latencyMs?: number; error?: string }
  > = {};

  // Check downstream services (degrade, don't die)
  const checks = [
    {
      name: "execution-engine",
      url: process.env.EXECUTION_ENGINE_URL ?? "http://localhost:8891",
    },
    {
      name: "gateway",
      url: process.env.GATEWAY_URL ?? "http://localhost:8890",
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

// ─── CLI Auth (Public — browser-based CLI login) ────────────────────────
app.route("/", cliAuthRoutes);

// ─── JWT Refresh (Public — no session required) ──────────────────────────
app.route("/", authRefreshRoutes);

// ─── Better Auth Routes (Public) ────────────────────────────────────────
app.on(["POST", "GET"], "/auth/*", async (c) => {
  const auth = createAuth(getDb());
  const response = await auth.handler(c.req.raw);
  return response;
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

// ─── Metrics (Public — Prometheus scrape target) ────────────────────────
app.route("/", metricsRoutes);

// ─── Daemon Event Route (Daemon Token Auth, no user session) ────────────
app.route("/", daemonEventRoutes);

// ─── GitHub Webhook Route (Webhook Signature Auth, no user session) ─────
app.route("/", githubWebhookRoutes);

// ─── Telegram Webhook Route (Secret Token Auth, no user session) ────────
app.route("/", telegramWebhookRoutes);

// ─── Stripe Webhook Route (Signature Auth, no user session) ─────────────
app.route("/", billingWebhookRoutes);

// ─── Auth Middleware ────────────────────────────────────────────────────
app.use("*", authMiddleware);

// ─── Mount Domain Routers (Protected) ───────────────────────────────────
app.route("/", workspaceRoutes);
app.route("/", projectRoutes);
app.route("/", repositoryRoutes);
app.route("/", taskRoutes);
app.route("/", sprintRoutes);
app.route("/", threadRoutes);
app.route("/", conversationRoutes);
app.route("/", sandboxRoutes);
app.route("/", flowRoutes);
app.route("/", activityRoutes);
app.route("/", costRoutes);
app.route("/", dashboardRoutes);
app.route("/", threadQueueRoutes);
app.route("/", environmentRoutes);
app.route("/", credentialRoutes);
app.route("/", mcpConfigRoutes);
app.route("/", setupScriptRoutes);
app.route("/", adminRoutes);
app.route("/", onboardingRoutes);
app.route("/", automationRoutes);
app.route("/", budgetRoutes);
app.route("/", usageRoutes);
app.route("/", billingRoutes);
app.route("/", githubReposRouter);
app.route("/", cliRoutes);
app.route("/", settingsRoutes);
app.route("/", harnessRoutes);
app.route("/", skillRoutes);
app.route("/", knowledgeRoutes);
app.route("/", integrationRoutes);
app.route("/", webhookFlowRoutes);
app.route("/", templateRoutes);
app.route("/", personaRoutes);
app.route("/", executionContextRoutes);
app.route("/", cliTokenRoutes);
app.route("/", tokenIntrospectRoutes);

const server = serve(
  {
    fetch: app.fetch,
    port: 8889,
  },
  async (info) => {
    console.log(`API server running on http://localhost:${info.port}`);

    // ─── Event Bus (PG LISTEN/NOTIFY) ─────────────────────────────
    try {
      await initEventBus();
    } catch (err) {
      console.error("[startup] Event bus init failed (non-fatal):", err);
    }

    // ─── Sandbox Event Listeners ──────────────────────────────────
    try {
      const { getEventBus } = await import("./lib/event-bus");
      initSandboxEventListeners(getEventBus(), getDb());
    } catch (err) {
      console.error(
        "[startup] Sandbox event listeners init failed (non-fatal):",
        err,
      );
    }

    // ─── WebSocket ────────────────────────────────────────────────
    const rt = getRealtimeHandler();
    rt.injectWebSocket(server);
    rt.channelManager.startHeartbeat();
    rt.channelManager.startIdleCleanup();
    console.log("WebSocket server ready on /api/ws/*");

    // ─── Event Bus -> WebSocket Invalidation ───────────────────
    try {
      const { getEventBus } = await import("./lib/event-bus");
      initWsInvalidation(getEventBus(), rt.channelManager, getDb());
    } catch (err) {
      console.error("[startup] WS invalidation init failed (non-fatal):", err);
    }

    // ─── Execution Services (monolith mode only) ────────────────
    // In microservice mode, these run in the execution engine process.
    const deploymentMode = process.env.FENNEC_DEPLOYMENT_MODE ?? "monolith";
    if (deploymentMode === "monolith") {
      // Start the thread queue processor (async task execution)
      const processor = getQueueProcessor(getDb());
      processor.start();

      // Start the turn processor (real-time chat)
      const turnProcessor = getTurnProcessor(getDb());
      turnProcessor.start();

      // Start sandbox cleanup schedule
      startCleanupSchedule(getDb());

      console.log(
        "[startup] Execution services started (FENNEC_DEPLOYMENT_MODE=monolith)",
      );
    } else {
      console.log(
        `[startup] Execution services skipped (FENNEC_DEPLOYMENT_MODE=${deploymentMode})`,
      );
    }
  },
);

// ─── Graceful Shutdown ──────────────────────────────────────────────────

const SHUTDOWN_TIMEOUT_MS = 10_000;

function gracefulShutdown(signal: string) {
  console.log(`[api-server] ${signal} received, shutting down gracefully...`);

  // Stop accepting new connections
  server.close(() => {
    console.log("[api-server] Server closed, no new connections accepted.");
  });

  // Stop monolith-mode execution services if running
  const deploymentMode = process.env.FENNEC_DEPLOYMENT_MODE ?? "monolith";
  if (deploymentMode === "monolith") {
    const db = getDb();
    getQueueProcessor(db).stop();
    getTurnProcessor(db).stop();
  }

  // Wait for in-flight requests to complete, then exit
  const forceExit = setTimeout(() => {
    console.log(
      `[api-server] Shutdown timeout (${SHUTDOWN_TIMEOUT_MS}ms) exceeded, forcing exit.`,
    );
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  // server.close callback fires when all connections are closed
  server.on("close", () => {
    console.log("[api-server] All connections drained, exiting.");
    clearTimeout(forceExit);
    process.exit(0);
  });
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
