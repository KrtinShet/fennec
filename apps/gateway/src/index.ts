import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { getProcessManager } from "./lib/process-manager";

const GATEWAY_PORT = parseInt(process.env.GATEWAY_PORT ?? "8890", 10);

const app = createApp();

serve(
  {
    fetch: app.fetch,
    port: GATEWAY_PORT,
  },
  (info) => {
    console.log(
      `[gateway] Daemon gateway running on http://localhost:${info.port}`,
    );
  },
);

// ─── Graceful Shutdown ──────────────────────────────────────────────────

function gracefulShutdown(signal: string) {
  console.log(`[gateway] ${signal} received, draining sessions...`);
  const pm = getProcessManager();
  pm.drainAndShutdown()
    .then(() => {
      console.log("[gateway] All sessions drained, exiting.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("[gateway] Error during drain:", err);
      process.exit(1);
    });
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
