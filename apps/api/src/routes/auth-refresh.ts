import { Hono } from "hono";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { tokens } from "@fennec/db";
import { issueSessionJWT } from "@fennec/auth";
import type { TokenScope } from "@fennec/types";
import { getDb } from "../lib/db";

const app = new Hono();

/**
 * POST /auth/refresh
 * Public (no session required) — exchanges a refresh token for a new JWT.
 */
app.post("/auth/refresh", async (c) => {
  const body = await c.req.json<{ refreshToken?: string }>();
  if (!body.refreshToken) {
    return c.json(
      { error: { code: "BAD_REQUEST", message: "refreshToken is required" } },
      400,
    );
  }

  const hash = crypto
    .createHash("sha256")
    .update(body.refreshToken)
    .digest("hex");

  const db = getDb();
  const rows = await db
    .select()
    .from(tokens)
    .where(eq(tokens.hash, hash))
    .limit(1);

  if (rows.length === 0) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "Invalid refresh token" } },
      401,
    );
  }

  const row = rows[0];

  if (row.revokedAt) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "Refresh token revoked" } },
      401,
    );
  }

  if (row.expiresAt <= new Date()) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "Refresh token expired" } },
      401,
    );
  }

  // Update lastUsedAt
  await db
    .update(tokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(tokens.id, row.id));

  const jwt = issueSessionJWT(
    row.userId,
    row.workspaceId ?? undefined,
    row.scopes as TokenScope[],
  );

  const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour

  return c.json({ jwt, expiresAt: expiresAt.toISOString() });
});

export default app;
