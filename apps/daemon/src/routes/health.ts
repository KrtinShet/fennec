import { Hono } from "hono";
import type { Lifecycle } from "../lifecycle.js";

export interface HealthDeps {
  lifecycle: Lifecycle;
  activeAgentCount: () => number;
  wsClientCount: () => number;
  authEnabled: boolean;
}

export function healthRoutes(deps: HealthDeps): Hono {
  const app = new Hono();

  app.get("/api/health", (c) => {
    const status = deps.lifecycle.status();
    return c.json({
      status: "ok",
      pid: process.pid,
      uptime: status.uptime,
      activeAgents: deps.activeAgentCount(),
      wsClients: deps.wsClientCount(),
      authEnabled: deps.authEnabled,
    });
  });

  return app;
}
