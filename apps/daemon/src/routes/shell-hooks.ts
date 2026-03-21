import { Hono } from "hono";
import type { TimelineService } from "../services/timeline-service.js";
import type { AttentionService } from "../services/attention-service.js";

export interface ShellHooksDeps {
  timelineService: TimelineService;
  attentionService: AttentionService;
}

export function shellHookRoutes(deps: ShellHooksDeps): Hono {
  const { timelineService, attentionService } = deps;
  const app = new Hono();

  // Pre-tool hook — record that a tool invocation is starting
  app.post("/api/hooks/pre-tool", async (c) => {
    const body = await c.req.json<{
      sessionId?: string;
      taskId?: string;
      projectId?: string;
      toolName?: string;
      toolUseId?: string;
      input?: string;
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
    if (!body.toolName) {
      return c.json({ error: "toolName is required" }, 400);
    }
    if (!body.toolUseId) {
      return c.json({ error: "toolUseId is required" }, 400);
    }

    await timelineService.startTool(
      body.sessionId,
      body.taskId,
      body.projectId,
      body.toolName,
      body.toolUseId,
      body.input,
    );

    return c.json({ ok: true }, 201);
  });

  // Post-tool hook — record that a tool invocation finished
  app.post("/api/hooks/post-tool", async (c) => {
    const body = await c.req.json<{
      toolUseId?: string;
      status?: "success" | "failure";
    }>();

    if (!body.toolUseId) {
      return c.json({ error: "toolUseId is required" }, 400);
    }

    const validStatuses = ["success", "failure"];
    if (!body.status || !validStatuses.includes(body.status)) {
      return c.json(
        { error: `status is required and must be one of: ${validStatuses.join(", ")}` },
        400,
      );
    }

    await timelineService.endTool(body.toolUseId, body.status);

    return c.json({ ok: true });
  });

  // Attention hook — update agent attention state (e.g., needs_input)
  app.post("/api/hooks/attention", async (c) => {
    const body = await c.req.json<{
      sessionId?: string;
      state?: string;
      reason?: string;
    }>();

    if (!body.sessionId) {
      return c.json({ error: "sessionId is required" }, 400);
    }
    if (!body.state) {
      return c.json({ error: "state is required" }, 400);
    }

    const validStates = ["idle", "working", "needs_input", "completed", "failed", "stuck"];
    if (!validStates.includes(body.state)) {
      return c.json(
        { error: `state must be one of: ${validStates.join(", ")}` },
        400,
      );
    }

    await attentionService.updateState(body.sessionId, {
      state: body.state as "idle" | "working" | "needs_input" | "completed" | "failed" | "stuck",
      reason: body.reason,
    });

    return c.json({ ok: true });
  });

  return app;
}
