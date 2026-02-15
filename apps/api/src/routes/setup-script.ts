import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as setupScriptService from "../services/setup-script";

const router = new Hono<AuthEnv>();

router.get("/repositories/:repositoryId/setup-script", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const data = await setupScriptService.getSetupScript({ db, repositoryId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/repositories/:repositoryId/setup-script", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const body = await c.req.json();
    const data = await setupScriptService.upsertSetupScript({
      db,
      repositoryId,
      content: body.content,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/repositories/:repositoryId/setup-script", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const data = await setupScriptService.deleteSetupScript({
      db,
      repositoryId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
