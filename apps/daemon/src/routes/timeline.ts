import { Hono } from "hono";
import type { TimelineService, TimelineEventKind, TimelineEvent } from "../services/timeline-service.js";

export interface TimelineEventRecord {
  id: string;
  sessionId: string;
  taskId: string;
  projectId: string;
  kind: TimelineEventKind;
  toolName?: string;
  toolInput?: string;
  status?: "pending" | "success" | "failure";
  durationMs?: number;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

function toRecord(event: TimelineEvent): TimelineEventRecord {
  return {
    id: event.id,
    sessionId: event.sessionId,
    taskId: event.taskId,
    projectId: event.projectId,
    kind: event.kind,
    toolName: event.toolName,
    toolInput: event.toolInput,
    status: event.status,
    durationMs: event.durationMs,
    timestamp: event.timestamp.toISOString(),
    metadata: event.metadata,
  };
}

const VALID_KINDS: readonly TimelineEventKind[] = [
  "tool_start",
  "tool_end",
  "prompt_submit",
  "attention_change",
  "error",
  "session_start",
  "session_end",
  "file_read",
  "file_write",
  "command_run",
  "search",
  "thinking",
];

export function timelineRoutes(service: TimelineService): Hono {
  const app = new Hono();

  // Get timeline for a session
  app.get("/api/timeline/:sessionId", (c) => {
    const sessionId = c.req.param("sessionId");
    const limitParam = c.req.query("limit");
    const offsetParam = c.req.query("offset");

    const limit = limitParam ? parseInt(limitParam, 10) : 100;
    const offset = offsetParam ? parseInt(offsetParam, 10) : 0;

    const events = service.getTimeline(sessionId, { limit, offset });
    return c.json(events.map(toRecord));
  });

  // Get stats for a session
  app.get("/api/timeline/:sessionId/stats", (c) => {
    const sessionId = c.req.param("sessionId");
    const stats = service.getStats(sessionId);
    return c.json(stats);
  });

  // Get project-wide timeline
  app.get("/api/timeline/project/:projectId", (c) => {
    const projectId = c.req.param("projectId");
    const limitParam = c.req.query("limit");
    const sinceParam = c.req.query("since");

    const limit = limitParam ? parseInt(limitParam, 10) : 100;
    const since = sinceParam ? new Date(sinceParam) : undefined;

    const events = service.getProjectTimeline(projectId, { limit, since });
    return c.json(events.map(toRecord));
  });

  // Record a timeline event (for external hooks)
  app.post("/api/timeline", async (c) => {
    const body = await c.req.json<{
      sessionId: string;
      taskId: string;
      projectId: string;
      kind: TimelineEventKind;
      toolName?: string;
      toolInput?: string;
      status?: "pending" | "success" | "failure";
      durationMs?: number;
      metadata?: Record<string, unknown>;
    }>();

    if (!body.sessionId) {
      return c.json({ error: "sessionId is required" }, 400);
    }
    if (!body.taskId) {
      return c.json({ error: "taskId is required" }, 400);
    }
    if (!body.projectId) {
      return c.json({ error: "projectId is required" }, 400);
    }
    if (!body.kind || !VALID_KINDS.includes(body.kind)) {
      return c.json(
        { error: `kind is required and must be one of: ${VALID_KINDS.join(", ")}` },
        400,
      );
    }

    const event = await service.recordEvent({
      sessionId: body.sessionId,
      taskId: body.taskId,
      projectId: body.projectId,
      kind: body.kind,
      toolName: body.toolName,
      toolInput: body.toolInput,
      status: body.status,
      durationMs: body.durationMs,
      metadata: body.metadata,
    });

    return c.json(toRecord(event), 201);
  });

  return app;
}
