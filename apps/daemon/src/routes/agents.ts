import { Hono } from "hono";
import type { AgentHandle } from "@fennec/core";

export interface AgentManager {
  listAgents(): AgentHandle[];
  spawn(config: { taskId: string; workspacePath: string; context: string }): Promise<AgentHandle>;
  send(sessionId: string, message: string): Promise<void>;
  kill(sessionId: string): Promise<void>;
}

export function agentRoutes(manager: AgentManager): Hono {
  const app = new Hono();

  app.get("/api/agents", (c) => {
    return c.json(manager.listAgents());
  });

  app.post("/api/agents/spawn", async (c) => {
    const body = await c.req.json<{
      taskId: string;
      workspacePath: string;
      context: string;
    }>();
    const handle = await manager.spawn(body);
    return c.json(handle, 201);
  });

  app.post("/api/agents/:id/send", async (c) => {
    const body = await c.req.json<{ message: string }>();
    await manager.send(c.req.param("id"), body.message);
    return c.json({ ok: true });
  });

  app.delete("/api/agents/:id", async (c) => {
    await manager.kill(c.req.param("id"));
    return c.json({ ok: true });
  });

  return app;
}
