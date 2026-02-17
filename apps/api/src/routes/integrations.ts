import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as integrationsService from "../services/integrations/index";
import { TelegramIntegration } from "../services/integrations/telegram";

const router = new Hono<AuthEnv>();

// GET /workspaces/:workspaceId/integrations — list integrations
router.get("/workspaces/:workspaceId/integrations", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const data = await integrationsService.getIntegrations({
      db,
      workspaceId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/integrations/:id — get integration
router.get("/workspaces/:workspaceId/integrations/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await integrationsService.getIntegration({
      db,
      integrationId: id,
    });
    if (!data) return c.json({ error: "Not found" }, 404);
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:workspaceId/integrations — create integration
router.post("/workspaces/:workspaceId/integrations", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await integrationsService.createIntegration({
      db,
      workspaceId,
      type: body.type,
      name: body.name,
      config: body.config ?? {},
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/integrations/:id — update integration
router.put("/workspaces/:workspaceId/integrations/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await integrationsService.updateIntegration({
      db,
      integrationId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// DELETE /workspaces/:workspaceId/integrations/:id — delete integration
router.delete("/workspaces/:workspaceId/integrations/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    await integrationsService.deleteIntegration({ db, integrationId: id });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:workspaceId/integrations/:id/test — test integration
router.post("/workspaces/:workspaceId/integrations/:id/test", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await integrationsService.testIntegration({
      db,
      integrationId: id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/integrations/:id/notifications — get notification prefs
router.get(
  "/workspaces/:workspaceId/integrations/:id/notifications",
  async (c) => {
    try {
      const db = getDb();
      const { id } = c.req.param();
      const data = await integrationsService.getNotificationPreferences({
        db,
        integrationId: id,
      });
      return c.json({ data });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

// PUT /workspaces/:workspaceId/integrations/:id/notifications — set notification pref
router.put(
  "/workspaces/:workspaceId/integrations/:id/notifications",
  async (c) => {
    try {
      const db = getDb();
      const { id } = c.req.param();
      const body = await c.req.json();
      const data = await integrationsService.setNotificationPreference({
        db,
        integrationId: id,
        event: body.event,
        channel: body.channel,
        enabled: body.enabled,
      });
      return c.json({ data });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

// POST /workspaces/:workspaceId/integrations/:id/telegram/register-webhook — register Telegram webhook
router.post(
  "/workspaces/:workspaceId/integrations/:id/telegram/register-webhook",
  async (c) => {
    try {
      const db = getDb();
      const { id } = c.req.param();
      const body = await c.req.json();
      const { webhookUrl } = body;

      if (!webhookUrl) {
        return c.json({ error: "webhookUrl is required" }, 400);
      }

      const integration = await integrationsService.getIntegration({
        db,
        integrationId: id,
      });

      if (!integration) {
        return c.json({ error: "Not found" }, 404);
      }

      if (integration.type !== "telegram") {
        return c.json({ error: "Not a Telegram integration" }, 400);
      }

      const tg = new TelegramIntegration();
      await tg.configure(integration.config as Record<string, unknown>);
      await tg.registerWebhook(webhookUrl);

      return c.json({ data: { success: true } });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

export { router as integrationRoutes };
