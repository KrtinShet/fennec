import { Hono } from "hono";
import type { AgentReplay } from "../services/agent-replay.js";
import type { ReplayStore } from "../stores/replay-store.js";

// ── Routes ───────────────────────────────────────────────

export function replayRoutes(store: ReplayStore, service: AgentReplay): Hono {
  const app = new Hono();

  // List replay records with optional filters
  app.get("/api/replay", async (c) => {
    const projectId = c.req.query("projectId");
    const agentType = c.req.query("agentType");
    const outcome = c.req.query("outcome") as "success" | "failure" | "timeout" | "cancelled" | undefined;
    const limitParam = c.req.query("limit");
    const offsetParam = c.req.query("offset");

    const validOutcomes = ["success", "failure", "timeout", "cancelled"];
    if (outcome && !validOutcomes.includes(outcome)) {
      return c.json({ error: `Invalid outcome '${outcome}'. Valid: ${validOutcomes.join(", ")}` }, 400);
    }

    const limit = limitParam ? parseInt(limitParam, 10) : undefined;
    const offset = offsetParam ? parseInt(offsetParam, 10) : undefined;

    const records = await store.list({ projectId, agentType, outcome, limit, offset });
    return c.json(records);
  });

  // Get aggregate statistics
  app.get("/api/replay/stats", async (c) => {
    const projectId = c.req.query("projectId");
    const agentType = c.req.query("agentType");
    const stats = await service.getStats({ projectId, agentType });
    return c.json(stats);
  });

  // Get replay by task ID
  app.get("/api/replay/task/:taskId", async (c) => {
    const taskId = c.req.param("taskId");
    const records = await store.getByTask(taskId);
    return c.json(records);
  });

  // Get single replay record
  app.get("/api/replay/:sessionId", async (c) => {
    const sessionId = c.req.param("sessionId");
    const record = await service.getReplay(sessionId);
    if (!record) {
      return c.json({ error: "Replay not found" }, 404);
    }
    return c.json(record);
  });

  return app;
}
