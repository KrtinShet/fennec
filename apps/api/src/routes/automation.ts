import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as automationService from "../services/automation";

const router = new Hono<AuthEnv>();

router.get("/workspaces/:workspaceId/automations", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const data = await automationService.listAutomations({ db, workspaceId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/workspaces/:workspaceId/automations", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await automationService.createAutomation({
      db,
      workspaceId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/workspaces/:workspaceId/automations/:automationId", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, automationId } = c.req.param();
    const data = await automationService.getAutomationById({
      db,
      automationId,
      workspaceId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.patch(
  "/workspaces/:workspaceId/automations/:automationId",
  async (c) => {
    try {
      const db = getDb();
      const { workspaceId, automationId } = c.req.param();
      const body = await c.req.json();
      const data = await automationService.updateAutomation({
        db,
        automationId,
        workspaceId,
        updates: body,
      });
      return c.json({ data });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

router.delete(
  "/workspaces/:workspaceId/automations/:automationId",
  async (c) => {
    try {
      const db = getDb();
      const { workspaceId, automationId } = c.req.param();
      const data = await automationService.deleteAutomation({
        db,
        automationId,
        workspaceId,
      });
      return c.json({ data });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

router.post(
  "/workspaces/:workspaceId/automations/:automationId/toggle",
  async (c) => {
    try {
      const db = getDb();
      const { workspaceId, automationId } = c.req.param();
      const data = await automationService.toggleAutomation({
        db,
        automationId,
        workspaceId,
      });
      return c.json({ data });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

export default router;
