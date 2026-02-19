import crypto from "node:crypto";
import type { DB } from "@fennec/db";
import { tokens } from "@fennec/db";
import { eq } from "drizzle-orm";
import type {
  TokenType,
  TokenScope,
  TokenPayload,
  IssuedToken,
  TokenMetadata,
} from "@fennec/types";
import {
  TokenInvalidError,
  TokenExpiredError,
  TokenRevokedError,
} from "./errors";

const DEFAULT_SCOPES: Record<TokenType, TokenScope[]> = {
  session: ["user:read", "user:write", "workspace:read"],
  cli: ["cli:read", "cli:write", "cli:execute"],
  daemon: ["daemon:write", "daemon:execute"],
  webhook: ["thread:read"],
};

const DEFAULT_TTL: Record<TokenType, number> = {
  session: 60 * 60, // 1 hour
  cli: 60 * 60 * 24 * 30, // 30 days
  daemon: 60 * 5, // 5 minutes
  webhook: 60 * 60 * 24 * 90, // 90 days
};

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function base64UrlEncode(data: string): string {
  return Buffer.from(data)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function signJwt(payload: TokenPayload, secret: string): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${header}.${body}.${signature}`;
}

export interface IssueTokenParams {
  userId: string;
  workspaceId?: string;
  executionContextId?: string;
  type: TokenType;
  scopes?: TokenScope[];
  ttlSeconds?: number;
}

export async function issueToken(
  db: DB,
  params: IssueTokenParams,
): Promise<IssuedToken> {
  const {
    userId,
    workspaceId,
    executionContextId,
    type,
    scopes = DEFAULT_SCOPES[type],
    ttlSeconds = DEFAULT_TTL[type],
  } = params;

  const rawToken = crypto.randomBytes(32).toString("hex");
  const hash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

  const [inserted] = await db
    .insert(tokens)
    .values({
      userId,
      workspaceId: workspaceId ?? null,
      type,
      hash,
      scopes,
      expiresAt,
    })
    .returning({ id: tokens.id });

  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET is not set");
  }

  const payload: TokenPayload = {
    sub: userId,
    iss: "fennec",
    aud: "fennec-api",
    iat: Math.floor(now.getTime() / 1000),
    exp: Math.floor(expiresAt.getTime() / 1000),
    jti: inserted.id,
    scope: scopes,
    wid: workspaceId,
    eid: executionContextId,
    typ: type,
  };

  const jwt = signJwt(payload, secret);

  return { token: rawToken, jwt, expiresAt };
}

export async function validateToken(
  db: DB,
  rawToken: string,
): Promise<TokenMetadata> {
  const hash = hashToken(rawToken);

  const rows = await db
    .select()
    .from(tokens)
    .where(eq(tokens.hash, hash))
    .limit(1);

  if (rows.length === 0) {
    throw new TokenInvalidError();
  }

  const row = rows[0];

  if (row.revokedAt) {
    throw new TokenRevokedError();
  }

  if (row.expiresAt <= new Date()) {
    throw new TokenExpiredError();
  }

  // Update lastUsedAt
  await db
    .update(tokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(tokens.id, row.id));

  return {
    id: row.id,
    userId: row.userId,
    workspaceId: row.workspaceId,
    type: row.type,
    scopes: row.scopes,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    lastUsedAt: row.lastUsedAt,
    createdAt: row.createdAt,
  };
}

export async function revokeToken(db: DB, tokenId: string): Promise<void> {
  await db
    .update(tokens)
    .set({ revokedAt: new Date() })
    .where(eq(tokens.id, tokenId));
}

/**
 * Refresh a daemon token: issue a new one with the same scope/context,
 * then revoke the old one. Returns the new raw token string.
 */
export async function refreshDaemonToken(
  db: DB,
  oldTokenMeta: TokenMetadata,
): Promise<string> {
  const newToken = await issueToken(db, {
    userId: oldTokenMeta.userId,
    workspaceId: oldTokenMeta.workspaceId ?? undefined,
    type: "daemon",
    scopes: oldTokenMeta.scopes as TokenScope[],
  });

  // Revoke old token (best-effort, non-blocking)
  await revokeToken(db, oldTokenMeta.id).catch(() => {});

  return newToken.token;
}
