import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { workspaceMember } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as projectService from "../services/project";

const router = new Hono<AuthEnv>();

async function verifyWorkspaceMembership(
  db: ReturnType<typeof getDb>,
  workspaceId: string,
  userId: string,
) {
  const [member] = await db
    .select({ id: workspaceMember.id })
    .from(workspaceMember)
    .where(
      and(
        eq(workspaceMember.workspaceId, workspaceId),
        eq(workspaceMember.userId, userId),
      ),
    )
    .limit(1);
  return !!member;
}

router.get("/workspaces/:workspaceId/projects", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const userId = c.get("userId");
    const isMember = await verifyWorkspaceMembership(db, workspaceId, userId);
    if (!isMember) {
      return c.json({ error: "FORBIDDEN" }, 403);
    }
    const data = await projectService.getProjectsByWorkspace({
      db,
      workspaceId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/workspaces/:workspaceId/projects", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const userId = c.get("userId");
    const isMember = await verifyWorkspaceMembership(db, workspaceId, userId);
    if (!isMember) {
      return c.json({ error: "FORBIDDEN" }, 403);
    }
    const body = await c.req.json();
    const data = await projectService.createProject({
      db,
      workspaceId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/projects/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    const data = await projectService.getProjectById({ db, projectId: id });
    // Verify the requesting user is a member of the project's workspace
    const isMember = await verifyWorkspaceMembership(
      db,
      data.workspaceId,
      userId,
    );
    if (!isMember) {
      return c.json({ error: "FORBIDDEN" }, 403);
    }
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/projects/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    // Look up project to get workspaceId, then verify membership
    const existing = await projectService.getProjectById({ db, projectId: id });
    const isMember = await verifyWorkspaceMembership(
      db,
      existing.workspaceId,
      userId,
    );
    if (!isMember) {
      return c.json({ error: "FORBIDDEN" }, 403);
    }
    const body = await c.req.json();
    const data = await projectService.updateProject({
      db,
      projectId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/projects/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    const existing = await projectService.getProjectById({ db, projectId: id });
    const isMember = await verifyWorkspaceMembership(
      db,
      existing.workspaceId,
      userId,
    );
    if (!isMember) {
      return c.json({ error: "FORBIDDEN" }, 403);
    }
    const data = await projectService.deleteProject({ db, projectId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/projects/:id/archive", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    const existing = await projectService.getProjectById({ db, projectId: id });
    const isMember = await verifyWorkspaceMembership(
      db,
      existing.workspaceId,
      userId,
    );
    if (!isMember) {
      return c.json({ error: "FORBIDDEN" }, 403);
    }
    const data = await projectService.archiveProject({ db, projectId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
