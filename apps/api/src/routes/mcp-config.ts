import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as mcpConfigService from "../services/mcp-config";

const router = new Hono<AuthEnv>();

router.get("/repositories/:repositoryId/mcp-servers", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const data = await mcpConfigService.listMcpServers({ db, repositoryId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/repositories/:repositoryId/mcp-servers", async (c) => {
  try {
    const db = getDb();
    const { repositoryId } = c.req.param();
    const body = await c.req.json();
    const data = await mcpConfigService.createMcpServer({
      db,
      repositoryId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/mcp-servers/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await mcpConfigService.updateMcpServer({
      db,
      mcpServerId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/mcp-servers/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await mcpConfigService.deleteMcpServer({
      db,
      mcpServerId: id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
