import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as environmentService from "../services/environment";

const router = new Hono<AuthEnv>();

router.get("/repositories/:repositoryId/env", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const data = await environmentService.listEnvVars({ db, repositoryId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/repositories/:repositoryId/env", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const body = await c.req.json();
    const data = await environmentService.createEnvVar({
      db,
      repositoryId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/env/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await environmentService.updateEnvVar({
      db,
      envVarId: id,
      ...body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/env/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await environmentService.deleteEnvVar({ db, envVarId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
