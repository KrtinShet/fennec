import { Hono } from "hono";
import {
  validateToken,
  TokenInvalidError,
  TokenExpiredError,
  TokenRevokedError,
} from "@fennec/auth";
import { getDb } from "../lib/db";
import type { AuthEnv } from "../middleware/auth";

const app = new Hono<AuthEnv>();

// In-memory cache for introspection results (30s TTL)
const introspectCache = new Map<
  string,
  { data: IntrospectResponse; expiresAt: number }
>();
const CACHE_TTL_MS = 30_000;

// Rate limiting: 100 req/min per IP
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 100;
const RATE_WINDOW_MS = 60_000;

interface IntrospectResponse {
  active: boolean;
  type?: string;
  userId?: string;
  workspaceId?: string | null;
  scopes?: string[];
  expiresAt?: string;
  issuedAt?: string;
}

function extractToken(
  authHeader: string | undefined,
  queryToken: string | undefined,
): string | null {
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  return queryToken ?? null;
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now >= entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  entry.count++;
  return entry.count <= RATE_LIMIT;
}

/**
 * GET /auth/introspect — Token introspection endpoint.
 * Accepts token via Authorization header or `token` query param.
 * Returns token metadata for valid tokens, { active: false } for invalid/expired/revoked.
 */
app.get("/auth/introspect", async (c) => {
  // Rate limit by IP
  const ip =
    c.req.header("x-forwarded-for") ?? c.req.header("x-real-ip") ?? "unknown";
  if (!checkRateLimit(ip)) {
    return c.json(
      { error: { code: "RATE_LIMITED", message: "Too many requests" } },
      429,
    );
  }

  const rawToken = extractToken(
    c.req.header("Authorization"),
    c.req.query("token"),
  );
  if (!rawToken) {
    return c.json({ active: false } satisfies IntrospectResponse);
  }

  // Check cache
  const cached = introspectCache.get(rawToken);
  if (cached && Date.now() < cached.expiresAt) {
    return c.json(cached.data);
  }

  try {
    const db = getDb();
    const meta = await validateToken(db, rawToken);

    const response: IntrospectResponse = {
      active: true,
      type: meta.type,
      userId: meta.userId,
      workspaceId: meta.workspaceId,
      scopes: meta.scopes,
      expiresAt: meta.expiresAt.toISOString(),
      issuedAt: meta.createdAt.toISOString(),
    };

    introspectCache.set(rawToken, {
      data: response,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return c.json(response);
  } catch (err) {
    // For security: no details on why the token is inactive
    if (
      err instanceof TokenInvalidError ||
      err instanceof TokenExpiredError ||
      err instanceof TokenRevokedError
    ) {
      const inactive: IntrospectResponse = { active: false };
      introspectCache.set(rawToken, {
        data: inactive,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      return c.json(inactive);
    }
    throw err;
  }
});

export const tokenIntrospectRoutes = app;
