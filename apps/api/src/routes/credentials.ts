import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { credential } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { requireWorkspaceMember } from "../lib/workspace-auth";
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
    const userId = c.get("userId");
    // Look up credential to get its workspaceId and verify membership
    const [cred] = await db
      .select({ workspaceId: credential.workspaceId })
      .from(credential)
      .where(eq(credential.id, id))
      .limit(1);
    if (!cred) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Credential not found" } },
        404,
      );
    }
    await requireWorkspaceMember(db, userId, cred.workspaceId);
    const body = await c.req.json();
    const data = await credentialService.updateCredential({
      db,
      credentialId: id,
      workspaceId: cred.workspaceId,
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
    const userId = c.get("userId");
    const [cred] = await db
      .select({ workspaceId: credential.workspaceId })
      .from(credential)
      .where(eq(credential.id, id))
      .limit(1);
    if (!cred) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Credential not found" } },
        404,
      );
    }
    await requireWorkspaceMember(db, userId, cred.workspaceId);
    const data = await credentialService.deleteCredential({
      db,
      credentialId: id,
      workspaceId: cred.workspaceId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
