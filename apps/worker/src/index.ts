import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { getDb } from "./lib/db";
import { JobRunner } from "./job-runner";
import { createCompileContextHandler } from "./jobs/context-compiler";
import { createCostCalculatorHandler } from "./jobs/cost-calculator";

// ─── Config ─────────────────────────────────────────────────────────────

const WORKER_PORT = parseInt(process.env.WORKER_PORT ?? "8892", 10);
const DATABASE_URL = process.env.DATABASE_URL;
const MAX_CONCURRENT_JOBS = parseInt(
  process.env.WORKER_MAX_CONCURRENT ?? "5",
  10,
);
const JOB_TIMEOUT_MS = parseInt(
  process.env.WORKER_JOB_TIMEOUT_MS ?? "120000",
  10,
);

if (!DATABASE_URL) {
  console.error("[worker] DATABASE_URL is required");
  process.exit(1);
}

// ─── Hono App (Health checks) ───────────────────────────────────────────

const app = new Hono();

app.get("/health", (c) => {
  return c.json({
    service: "worker",
    status: "ok",
    uptime: process.uptime(),
    version: "0.1.0",
  });
});

app.get("/ready", (c) => {
  // Check that the DB connection is available
  try {
    getDb();
    return c.json({
      status: "ok",
      dependencies: { database: "connected" },
    });
  } catch {
    return c.json(
      {
        status: "error",
        dependencies: { database: "disconnected" },
      },
      503,
    );
  }
});

// ─── Start ──────────────────────────────────────────────────────────────

let jobRunner: JobRunner | null = null;

serve(
  {
    fetch: app.fetch,
    port: WORKER_PORT,
  },
  async (info) => {
    console.log(`[worker] Running on http://localhost:${info.port}`);

    const db = getDb();

    // ─── Job Runner ─────────────────────────────────────────────
    jobRunner = new JobRunner(DATABASE_URL!, {
      maxConcurrentJobs: MAX_CONCURRENT_JOBS,
      jobTimeoutMs: JOB_TIMEOUT_MS,
    });

    // Register job handlers
    jobRunner.subscribe(
      "worker:compile_context",
      createCompileContextHandler(db, jobRunner),
    );
    jobRunner.subscribe(
      "worker:calculate_cost",
      createCostCalculatorHandler(db),
    );

    // Start listening
    try {
      await jobRunner.start();
      console.log("[worker] Job runner started");
    } catch (err) {
      console.error("[worker] Failed to start job runner:", err);
      process.exit(1);
    }

    console.log("[worker] All systems operational");
  },
);

// ─── Graceful Shutdown ──────────────────────────────────────────────────

process.on("SIGTERM", async () => {
  console.log("[worker] SIGTERM received, shutting down...");
  if (jobRunner) {
    await jobRunner.stop();
  }
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("[worker] SIGINT received, shutting down...");
  if (jobRunner) {
    await jobRunner.stop();
  }
  process.exit(0);
});
