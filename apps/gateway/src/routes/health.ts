import { execSync } from "node:child_process";
import type { Context } from "hono";
import { getProcessManager } from "../lib/process-manager";
import type { GatewayHealthResponse } from "@fennec/types";

const startTime = Date.now();
const GATEWAY_VERSION = "1";

export function healthRoute(c: Context) {
  const pm = getProcessManager();
  const activeSessions = pm.getActiveSessions();
  const maxSessions = pm.getMaxSessions();
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  const status: GatewayHealthResponse["status"] =
    activeSessions / maxSessions > 0.9 ? "degraded" : "ok";

  const response: GatewayHealthResponse = {
    status,
    activeSessions,
    maxSessions,
    uptime,
    version: GATEWAY_VERSION,
  };

  return c.json(response);
}

export function readyRoute(c: Context) {
  // Verify Claude CLI binary is accessible
  try {
    execSync("which claude", { timeout: 2000, stdio: "pipe" });
    return c.json({ status: "ok", dependencies: { claudeCli: "available" } });
  } catch {
    return c.json(
      {
        status: "error",
        dependencies: { claudeCli: "not found" },
      },
      503,
    );
  }
}
