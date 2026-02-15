import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as credentialService from "../services/credentials";

const router = new Hono<AuthEnv>();

router.get("/workspaces/:workspaceId/credentials", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const data = await credentialService.listCredentials({ db, workspaceId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/workspaces/:workspaceId/credentials", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await credentialService.createCredential({
      db,
      workspaceId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/credentials/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await credentialService.updateCredential({
      db,
      credentialId: id,
      ...body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/credentials/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await credentialService.deleteCredential({
      db,
      credentialId: id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
