import { Hono } from "hono";
import type { AttentionService, AttentionState, AttentionEntry } from "../services/attention-service.js";

export interface AttentionEntryRecord {
  sessionId: string;
  taskId: string;
  projectId: string;
  state: AttentionState;
  title: string;
  reason?: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

function toRecord(entry: AttentionEntry): AttentionEntryRecord {
  return {
    sessionId: entry.sessionId,
    taskId: entry.taskId,
    projectId: entry.projectId,
    state: entry.state,
    title: entry.title,
    reason: entry.reason,
    updatedAt: entry.updatedAt.toISOString(),
    metadata: entry.metadata,
  };
}

const VALID_STATES: readonly AttentionState[] = [
  "idle",
  "working",
  "needs_input",
  "completed",
  "failed",
  "stuck",
];

export function attentionRoutes(service: AttentionService): Hono {
  const app = new Hono();

  // List all attention entries (sorted by priority)
  app.get("/api/attention", (c) => {
    const entries = service.getAll();
    return c.json(entries.map(toRecord));
  });

  // List entries that need human input (needs_input, failed, stuck)
  app.get("/api/attention/needs-input", (c) => {
    const entries = service.getNeedsAttention();
    return c.json(entries.map(toRecord));
  });

  // Update attention state for a session
  app.post("/api/attention/:sessionId", async (c) => {
    const sessionId = c.req.param("sessionId");
    const body = await c.req.json<{
      state: AttentionState;
      reason?: string;
      taskId?: string;
      projectId?: string;
      title?: string;
      metadata?: Record<string, unknown>;
    }>();

    if (!body.state || !VALID_STATES.includes(body.state)) {
      return c.json(
        { error: `state is required and must be one of: ${VALID_STATES.join(", ")}` },
        400,
      );
    }

    await service.updateState(sessionId, {
      state: body.state,
      reason: body.reason,
      taskId: body.taskId,
      projectId: body.projectId,
      title: body.title,
      metadata: body.metadata,
    });

    const entry = service.getBySession(sessionId);
    return c.json(entry ? toRecord(entry) : { sessionId, state: body.state });
  });

  // Dismiss attention (back to working)
  app.post("/api/attention/:sessionId/dismiss", (c) => {
    const sessionId = c.req.param("sessionId");
    service.dismiss(sessionId);
    const entry = service.getBySession(sessionId);
    return c.json(entry ? toRecord(entry) : { sessionId, state: "working" });
  });

  return app;
}
