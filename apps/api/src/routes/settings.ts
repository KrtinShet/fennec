import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as settingsService from "../services/settings";

const router = new Hono<AuthEnv>();

// GET /workspaces/:workspaceId/settings — get all settings for workspace
router.get("/workspaces/:workspaceId/settings", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const data = await settingsService.getSettings({ db, workspaceId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/settings/:key — get a single setting
router.get("/workspaces/:workspaceId/settings/:key", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, key } = c.req.param();
    const value = await settingsService.getSetting({ db, workspaceId, key });
    return c.json({ data: { key, value } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/settings — bulk update settings
router.put("/workspaces/:workspaceId/settings", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await settingsService.upsertSettings({
      db,
      workspaceId,
      settings: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/settings/:key — update a single setting
router.put("/workspaces/:workspaceId/settings/:key", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, key } = c.req.param();
    const body = await c.req.json();
    const data = await settingsService.upsertSetting({
      db,
      workspaceId,
      key,
      value: body.value,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// DELETE /workspaces/:workspaceId/settings/:key — delete a setting
router.delete("/workspaces/:workspaceId/settings/:key", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, key } = c.req.param();
    await settingsService.deleteSetting({ db, workspaceId, key });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
