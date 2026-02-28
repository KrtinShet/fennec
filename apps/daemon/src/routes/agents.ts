import { Hono } from "hono";
import { z } from "zod";
import type { AgentHandle } from "@fennec/core";

const spawnSchema = z.object({
  taskId: z.string().min(1, "taskId is required"),
  workspacePath: z.string().min(1, "workspacePath is required"),
  context: z.string({ error: "context is required" }),
});

const sendSchema = z.object({
  message: z.string().min(1, "message is required"),
});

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
    const body = await c.req.json();
    const parsed = spawnSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const handle = await manager.spawn(parsed.data);
    return c.json(handle, 201);
  });

  app.post("/api/agents/:id/send", async (c) => {
    try {
      const body = await c.req.json();
      const parsed = sendSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
      }
      await manager.send(c.req.param("id"), parsed.data.message);
      return c.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      return c.json({ error: msg }, 404);
    }
  });

  app.delete("/api/agents/:id", async (c) => {
    try {
      await manager.kill(c.req.param("id"));
      return c.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      return c.json({ error: msg }, 404);
    }
  });

  return app;
}
