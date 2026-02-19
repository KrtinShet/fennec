/**
 * JWT Session Migration (E44-S02)
 *
 * Migration playbook:
 * 1. Set ENABLE_JWT_AUTH=false (default) — both JWT and session cookie auth work
 * 2. Deploy, verify JWT auth works alongside session cookies
 * 3. Set ENABLE_JWT_AUTH=true — session cookie auth only works if JWT is also present
 * 4. After migration window, remove session cookie fallback entirely
 */
import { createMiddleware } from "hono/factory";
import {
  createAuth,
  type Session,
  type User,
  verifyJWT,
  issueSessionJWT,
  jwtRemainingTTLFraction,
  type SessionJWTClaims,
} from "@fennec/auth";
import type { TokenScope } from "@fennec/types";
import { getDb } from "../lib/db";

export type AuthEnv = {
  Variables: {
    userId: string;
    session: { session: Session; user: User } | null;
    scopes: string[];
    tokenType: "jwt" | "session";
  };
};

let _auth: ReturnType<typeof createAuth> | null = null;

function getAuth() {
  if (!_auth) {
    _auth = createAuth(getDb());
  }
  return _auth;
}

const PUBLIC_PATHS = ["/health", "/ready", "/metrics"]; // exact match
const PUBLIC_PREFIXES = ["/auth/", "/ws/"]; // prefix match

function isJwtAuthEnabled(): boolean {
  return process.env.ENABLE_JWT_AUTH === "true";
}

export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
  const path = c.req.path.replace(/^\/api/, "");
  if (
    PUBLIC_PATHS.includes(path) ||
    PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    await next();
    return;
  }

  // Try JWT from Authorization header first
  const authHeader = c.req.header("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    try {
      const claims = verifyJWT(token);
      c.set("userId", claims.sub);
      c.set("session", null);
      c.set("scopes", claims.scope.split(" "));
      c.set("tokenType", "jwt");

      // Auto-refresh: if TTL < 50% remaining, issue new JWT in response header
      if (jwtRemainingTTLFraction(claims) < 0.5) {
        const newJwt = issueSessionJWT(
          claims.sub,
          claims.wid,
          claims.scope.split(" ") as TokenScope[],
        );
        c.header("X-JWT-Refresh", newJwt);
      }

      await next();
      return;
    } catch {
      // JWT invalid — fall through to session cookie if allowed
      if (isJwtAuthEnabled()) {
        return c.json(
          {
            error: { code: "UNAUTHORIZED", message: "Invalid or expired JWT" },
          },
          401,
        );
      }
    }
  }

  // Fall back to session cookie (backward compatibility)
  const auth = getAuth();
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!session) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      401,
    );
  }

  c.set("userId", session.user.id);
  c.set("session", session);
  c.set("scopes", ["user:read", "user:write", "workspace:read"]);
  c.set("tokenType", "session");
  await next();
});
