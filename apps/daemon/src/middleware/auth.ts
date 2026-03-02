import { createMiddleware } from "hono/factory";
import { jwtVerify, type JWTPayload } from "jose";
import type { DaemonConfig } from "../config.js";
import type { AuthUser, Role } from "./auth-context.js";
import { ROLE_HIERARCHY } from "./auth-context.js";

/** Paths that never require authentication. */
const PUBLIC_PATHS = new Set([
  "/api/health",
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/refresh",
]);

/** Path prefixes that never require authentication. */
const PUBLIC_PREFIXES = ["/api/invites/"];

/**
 * Multi-mode auth middleware. Behavior depends on `config.auth.mode`:
 *
 * - `local`   — all requests pass through with no auth (backward-compatible default).
 * - `api-key` — existing single shared API key via `config.apiKey`.
 * - `jwt`     — full JWT verification with per-user identity on the Hono context.
 *
 * WebSocket upgrade requests in JWT mode also accept `?token=<jwt>` as a query
 * parameter for browser clients that cannot set Authorization headers on WS.
 */
export function authMiddleware(config: DaemonConfig) {
  const mode = config.auth.mode;

  // Pre-encode the JWT secret once (if configured).
  const jwtSecret = config.auth.jwtSecret
    ? new TextEncoder().encode(config.auth.jwtSecret)
    : undefined;

  return createMiddleware(async (c, next) => {
    // Public paths always bypass auth.
    if (PUBLIC_PATHS.has(c.req.path) || PUBLIC_PREFIXES.some((p) => c.req.path.startsWith(p))) {
      return next();
    }

    // --- Local mode: no auth required, but honor JWT if present ---
    if (mode === "local") {
      if (jwtSecret) {
        const header = c.req.header("Authorization");
        const match = header?.match(/^Bearer\s+(.+)$/);
        const token = match?.[1];
        if (token) {
          try {
            const { payload } = await jwtVerify(token, jwtSecret);
            c.set("user", extractUser(payload, config));
          } catch {
            // In local mode, invalid tokens are silently ignored.
          }
        }
      }
      return next();
    }

    // --- API-key mode: single shared key ---
    if (mode === "api-key") {
      if (!config.apiKey) {
        // No key configured — pass through (same as old behavior).
        return next();
      }

      const header = c.req.header("Authorization");
      if (!header) {
        return c.json(
          { error: "Missing Authorization header", code: "UNAUTHORIZED", status: 401 },
          401,
        );
      }

      const match = header.match(/^Bearer\s+(.+)$/);
      if (!match || match[1] !== config.apiKey) {
        return c.json(
          { error: "Invalid API key", code: "UNAUTHORIZED", status: 401 },
          401,
        );
      }

      return next();
    }

    // --- JWT mode ---
    if (!jwtSecret) {
      return c.json(
        { error: "JWT auth configured but no jwtSecret set", code: "SERVER_MISCONFIGURED", status: 500 },
        500,
      );
    }

    // Extract token: Authorization header first, then ?token= query param (for WS).
    let token: string | undefined;

    const header = c.req.header("Authorization");
    if (header) {
      const match = header.match(/^Bearer\s+(.+)$/);
      token = match?.[1];
    }

    if (!token) {
      token = c.req.query("token") ?? undefined;
    }

    if (!token) {
      return c.json(
        { error: "Missing authentication token", code: "UNAUTHORIZED", status: 401 },
        401,
      );
    }

    try {
      const { payload } = await jwtVerify(token, jwtSecret);
      const user = extractUser(payload, config);
      c.set("user", user);
      return next();
    } catch {
      return c.json(
        { error: "Invalid or expired token", code: "UNAUTHORIZED", status: 401 },
        401,
      );
    }
  });
}

/**
 * Extract AuthUser from a verified JWT payload.
 * Expected claims: `sub` (user ID), `email`, `org_id`, `role`.
 */
function extractUser(payload: JWTPayload, config: DaemonConfig): AuthUser {
  const id = payload.sub ?? "";
  const email = (typeof payload["email"] === "string" ? payload["email"] : "") as string;
  const orgId = (typeof payload["org_id"] === "string" ? payload["org_id"] : config.auth.defaultOrg ?? "") as string;

  const rawRole = typeof payload["role"] === "string" ? payload["role"] : "viewer";
  const role: Role = (ROLE_HIERARCHY as readonly string[]).includes(rawRole)
    ? (rawRole as Role)
    : "viewer";

  return { id, email, orgId, role };
}
