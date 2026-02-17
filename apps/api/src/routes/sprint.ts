import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { project } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as sprintService from "../services/sprint";
import {
  startSprintExecution,
  getSprintProgress,
  insertSprintCompletionMessage,
} from "../services/sprint-executor";
import { broadcastSprintUpdate } from "@fennec/realtime";
import { getChannelManager } from "../lib/realtime";

const app = new Hono<AuthEnv>();

app.get("/projects/:projectId/sprints", async (c) => {
  try {
    const data = await sprintService.getSprintsByProject({
      db: getDb(),
      projectId: c.req.param("projectId"),
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.post("/projects/:projectId/sprints", async (c) => {
  try {
    const body = await c.req.json();
    const projectId = c.req.param("projectId");

    const [proj] = await getDb()
      .select({ workspaceId: project.workspaceId })
      .from(project)
      .where(eq(project.id, projectId))
      .limit(1);
    if (!proj) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Project not found" } },
        404,
      );
    }

    const data = await sprintService.createSprint({
      db: getDb(),
      projectId,
      workspaceId: proj.workspaceId,
      name: body.name,
      goal: body.goal,
      description: body.description,
      startDate: body.startDate ? new Date(body.startDate) : undefined,
      endDate: body.endDate ? new Date(body.endDate) : undefined,
      taskIds: body.taskIds,
    });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastSprintUpdate(cm, userId, data.id, "created", body.name);
    } catch {
      // fire-and-forget
    }

    return c.json({ data, message: "Sprint created" }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.get("/projects/:projectId/sprints/:id", async (c) => {
  try {
    const data = await sprintService.getSprintById({
      db: getDb(),
      sprintId: c.req.param("id"),
      projectId: c.req.param("projectId"),
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.put("/projects/:projectId/sprints/:id", async (c) => {
  try {
    const body = await c.req.json();
    // Only allow specific fields to be updated
    const allowedUpdates: Record<string, unknown> = {};
    for (const key of [
      "name",
      "goal",
      "description",
      "status",
      "startDate",
      "endDate",
    ] as const) {
      if (body[key] !== undefined) {
        allowedUpdates[key] =
          key === "startDate" || key === "endDate"
            ? new Date(body[key])
            : body[key];
      }
    }
    const data = await sprintService.updateSprint({
      db: getDb(),
      sprintId: c.req.param("id"),
      projectId: c.req.param("projectId"),
      updates: allowedUpdates,
    });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastSprintUpdate(
        cm,
        userId,
        c.req.param("id"),
        body.status ?? "updated",
      );
    } catch {
      // fire-and-forget
    }

    return c.json({ data, message: "Sprint updated" });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.delete("/projects/:projectId/sprints/:id", async (c) => {
  try {
    await sprintService.deleteSprint({
      db: getDb(),
      sprintId: c.req.param("id"),
      projectId: c.req.param("projectId"),
    });
    return c.json({ data: null, message: "Sprint deleted" });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.get("/projects/:projectId/sprints/:id/progress", async (c) => {
  try {
    const data = await getSprintProgress({
      db: getDb(),
      sprintId: c.req.param("id"),
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.post("/projects/:projectId/sprints/:id/start", async (c) => {
  try {
    const data = await sprintService.startSprint({
      db: getDb(),
      sprintId: c.req.param("id"),
      projectId: c.req.param("projectId"),
    });

    const execResult = await startSprintExecution({
      db: getDb(),
      sprintId: c.req.param("id"),
    });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastSprintUpdate(cm, userId, c.req.param("id"), "started");
    } catch {
      // fire-and-forget
    }

    return c.json({
      data,
      message: "Sprint started",
      execution: execResult,
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.post("/projects/:projectId/sprints/:id/complete", async (c) => {
  try {
    const data = await sprintService.completeSprint({
      db: getDb(),
      sprintId: c.req.param("id"),
      projectId: c.req.param("projectId"),
    });

    try {
      await insertSprintCompletionMessage({
        db: getDb(),
        sprintId: c.req.param("id"),
      });
    } catch {
      // fire-and-forget
    }

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastSprintUpdate(cm, userId, c.req.param("id"), "completed");
    } catch {
      // fire-and-forget
    }

    return c.json({ data, message: "Sprint completed" });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default app;
