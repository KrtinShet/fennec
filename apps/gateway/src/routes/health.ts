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
  // The gateway is ready if it has started successfully.
  // In production, this would check sandbox provider connectivity.
  // For now, always ready if the server is up.
  return c.json({ status: "ok" });
}
