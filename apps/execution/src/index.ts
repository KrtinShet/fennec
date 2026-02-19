import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { getDb } from "./lib/db";
import { initEventBus, getEventBus } from "./lib/event-bus";
import { getQueueProcessor } from "./services/queue";
import { getTurnProcessor } from "./services/turn-processor";
import {
  startCleanupSchedule,
  initSandboxEventListeners,
} from "./services/sandbox-manager";

const EXECUTION_PORT = parseInt(process.env.EXECUTION_PORT ?? "8891", 10);

const app = createApp();

serve(
  {
    fetch: app.fetch,
    port: EXECUTION_PORT,
  },
  async (info) => {
    console.log(`[execution-engine] Running on http://localhost:${info.port}`);

    const db = getDb();

    // ─── Event Bus (PG LISTEN/NOTIFY) ─────────────────────────────
    try {
      await initEventBus();
      console.log("[execution-engine] Event bus connected");
    } catch (err) {
      console.error(
        "[execution-engine] Event bus init failed (non-fatal):",
        err,
      );
    }

    // ─── Sandbox Event Listeners ──────────────────────────────────
    try {
      initSandboxEventListeners(getEventBus(), db);
    } catch (err) {
      console.error(
        "[execution-engine] Sandbox event listeners init failed (non-fatal):",
        err,
      );
    }

    // ─── pg LISTEN handlers for execution triggers ────────────────
    // The queue processor subscribes to task_queued events and the turn
    // processor subscribes to turn_created events via the event bus in
    // their start() methods. Future: add dedicated pg channels
    // (execution_engine:task_queued, execution_engine:turn_pending) for
    // cross-process notifications from the API server.

    // ─── Start Queue Processor ────────────────────────────────────
    const queueProcessor = getQueueProcessor(db);
    queueProcessor.start();

    // ─── Start Turn Processor ─────────────────────────────────────
    const turnProcessor = getTurnProcessor(db);
    turnProcessor.start();

    // ─── Start Sandbox Cleanup Schedule ───────────────────────────
    startCleanupSchedule(db);

    console.log("[execution-engine] All processors started");
  },
);

// ─── Graceful Shutdown ──────────────────────────────────────────────────

process.on("SIGTERM", () => {
  console.log("[execution-engine] SIGTERM received, shutting down...");
  const db = getDb();
  const queueProcessor = getQueueProcessor(db);
  const turnProcessor = getTurnProcessor(db);
  queueProcessor.stop();
  turnProcessor.stop();
  process.exit(0);
});
