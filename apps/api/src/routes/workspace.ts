import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { requirePermission } from "../middleware/workspace-permission";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as workspaceService from "../services/workspace";

const app = new Hono<AuthEnv>();

app.get("/workspaces", async (c) => {
  try {
    const data = await workspaceService.getWorkspaces({
      db: getDb(),
      userId: c.get("userId"),
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.post("/workspaces", async (c) => {
  try {
    const body = await c.req.json();
    const slug =
      body.slug ||
      body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const data = await workspaceService.createWorkspace({
      db: getDb(),
      userId: c.get("userId"),
      name: body.name,
      slug,
      description: body.description,
      accentColor: body.accentColor ?? body.accent,
    });
    return c.json({ data, message: "Workspace created" }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.get("/workspaces/:id", requirePermission("workspace:read"), async (c) => {
  try {
    const data = await workspaceService.getWorkspaceById({
      db: getDb(),
      workspaceId: c.get("workspace")!.id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.put("/workspaces/:id", requirePermission("workspace:write"), async (c) => {
  try {
    const body = await c.req.json();
    const data = await workspaceService.updateWorkspace({
      db: getDb(),
      workspaceId: c.get("workspace")!.id,
      updates: body,
    });
    return c.json({ data, message: "Workspace updated" });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

app.delete(
  "/workspaces/:id",
  requirePermission("workspace:admin"),
  async (c) => {
    try {
      await workspaceService.deleteWorkspace({
        db: getDb(),
        workspaceId: c.get("workspace")!.id,
      });
      return c.json({ data: null, message: "Workspace deleted" });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

app.get(
  "/workspaces/:id/members",
  requirePermission("workspace:read"),
  async (c) => {
    try {
      const data = await workspaceService.getWorkspaceMembers({
        db: getDb(),
        workspaceId: c.get("workspace")!.id,
      });
      return c.json({ data });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

app.post(
  "/workspaces/:id/members",
  requirePermission("workspace:admin"),
  async (c) => {
    try {
      const body = await c.req.json();
      const data = await workspaceService.addWorkspaceMember({
        db: getDb(),
        workspaceId: c.get("workspace")!.id,
        userId: body.userId,
        role: body.role,
      });
      return c.json({ data, message: "Member added" }, 201);
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

app.put(
  "/workspaces/:id/members/:memberId",
  requirePermission("workspace:admin"),
  async (c) => {
    try {
      const body = await c.req.json();
      const data = await workspaceService.updateMemberRole({
        db: getDb(),
        memberId: c.req.param("memberId"),
        role: body.role,
      });
      return c.json({ data, message: "Member role updated" });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

app.delete(
  "/workspaces/:id/members/:memberId",
  requirePermission("workspace:admin"),
  async (c) => {
    try {
      await workspaceService.removeWorkspaceMember({
        db: getDb(),
        memberId: c.req.param("memberId"),
      });
      return c.json({ data: null, message: "Member removed" });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

export default app;
