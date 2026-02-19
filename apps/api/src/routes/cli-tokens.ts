import { Hono } from "hono";
import { issueToken, revokeToken } from "@fennec/auth";
import { tokens } from "@fennec/db";
import { eq, and, isNull, gt } from "drizzle-orm";
import { getDb } from "../lib/db";
import { emitAuthEvent, buildAuthEvent } from "../lib/auth-audit";
import type { AuthEnv } from "../middleware/auth";

const app = new Hono<AuthEnv>();

/**
 * POST /auth/tokens/cli — Issue a CLI token for the authenticated user.
 */
app.post("/auth/tokens/cli", async (c) => {
  const userId = c.get("userId");
  const body = await c.req.json().catch(() => ({}));
  const scopes = body.scopes;
  const workspaceId = body.workspaceId;

  const db = getDb();
  const issued = await issueToken(db, {
    userId,
    workspaceId,
    type: "cli",
    scopes,
    ttlSeconds: 30 * 24 * 3600,
  });

  emitAuthEvent(
    buildAuthEvent("token.issued", {
      actorId: userId,
      tokenType: "cli",
      workspaceId,
      resource: "/auth/tokens/cli",
      outcome: "success",
      ip: c.req.header("x-forwarded-for") ?? null,
      userAgent: c.req.header("user-agent") ?? null,
    }),
  );

  return c.json({
    token: issued.token,
    jwt: issued.jwt,
    expiresAt: issued.expiresAt.toISOString(),
    scopes: scopes ?? ["cli:read", "cli:write", "cli:execute"],
  });
});

/**
 * GET /auth/tokens — List active tokens for the authenticated user.
 */
app.get("/auth/tokens", async (c) => {
  const userId = c.get("userId");
  const db = getDb();
  const rows = await db
    .select({
      id: tokens.id,
      type: tokens.type,
      scopes: tokens.scopes,
      expiresAt: tokens.expiresAt,
      lastUsedAt: tokens.lastUsedAt,
      createdAt: tokens.createdAt,
    })
    .from(tokens)
    .where(
      and(
        eq(tokens.userId, userId),
        isNull(tokens.revokedAt),
        gt(tokens.expiresAt, new Date()),
      ),
    );

  return c.json({ data: rows });
});

/**
 * DELETE /auth/tokens/:id — Revoke a token owned by the authenticated user.
 */
app.delete("/auth/tokens/:id", async (c) => {
  const userId = c.get("userId");
  const tokenId = c.req.param("id");
  const db = getDb();

  const rows = await db
    .select({ userId: tokens.userId })
    .from(tokens)
    .where(eq(tokens.id, tokenId))
    .limit(1);

  if (rows.length === 0) {
    return c.json({ error: "Token not found" }, 404);
  }
  if (rows[0].userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  await revokeToken(db, tokenId);

  emitAuthEvent(
    buildAuthEvent("token.revoked", {
      actorId: userId,
      tokenType: "cli",
      resource: `/auth/tokens/${tokenId}`,
      outcome: "success",
      ip: c.req.header("x-forwarded-for") ?? null,
      userAgent: c.req.header("user-agent") ?? null,
    }),
  );

  return c.json({ ok: true });
});

/**
 * POST /auth/tokens/:id/rotate — Atomically revoke old token and issue new one.
 */
app.post("/auth/tokens/:id/rotate", async (c) => {
  const userId = c.get("userId");
  const tokenId = c.req.param("id");
  const db = getDb();

  const rows = await db
    .select()
    .from(tokens)
    .where(eq(tokens.id, tokenId))
    .limit(1);

  if (rows.length === 0) {
    return c.json({ error: "Token not found" }, 404);
  }
  const oldToken = rows[0];
  if (oldToken.userId !== userId) {
    return c.json({ error: "Forbidden" }, 403);
  }
  if (oldToken.revokedAt) {
    return c.json({ error: "Token already revoked" }, 410);
  }

  // Issue new token first, then revoke old — ensures no window where neither is valid
  const result = await issueToken(db, {
    userId,
    workspaceId: oldToken.workspaceId ?? undefined,
    type: "cli",
    scopes: oldToken.scopes as Parameters<typeof issueToken>[1]["scopes"],
    ttlSeconds: 30 * 24 * 3600,
  });
  await revokeToken(db, tokenId);

  emitAuthEvent(
    buildAuthEvent("token.rotated", {
      actorId: userId,
      tokenType: "cli",
      workspaceId: oldToken.workspaceId,
      resource: `/auth/tokens/${tokenId}/rotate`,
      outcome: "success",
      ip: c.req.header("x-forwarded-for") ?? null,
      userAgent: c.req.header("user-agent") ?? null,
    }),
  );

  return c.json({
    token: result.token,
    jwt: result.jwt,
    expiresAt: result.expiresAt.toISOString(),
  });
});

export const cliTokenRoutes = app;
