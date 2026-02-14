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

const app = new Hono<AuthEnv>().basePath("/api");

// ─── CORS ────────────────────────────────────────────────────────────────
app.use(
  "*",
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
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

// ─── Auth Middleware ────────────────────────────────────────────────────
app.use("*", authMiddleware);

// ─── Mount Domain Routers (Protected) ───────────────────────────────────
app.route("/", workspaceRoutes);
app.route("/", projectRoutes);
app.route("/", repositoryRoutes);
app.route("/", taskRoutes);
app.route("/", sprintRoutes);
app.route("/", threadRoutes);
app.route("/", flowRoutes);
app.route("/", activityRoutes);
app.route("/", costRoutes);
app.route("/", dashboardRoutes);

serve(
  {
    fetch: app.fetch,
    port: 3001,
  },
  (info) => {
    console.log(`API server running on http://localhost:${info.port}`);
  },
);
