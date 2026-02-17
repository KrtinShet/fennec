import { createMiddleware } from "hono/factory";
import { createAuth, type Session, type User } from "@fennec/auth";
import { getDb } from "../lib/db";

export type AuthEnv = {
  Variables: {
    userId: string;
    session: { session: Session; user: User };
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

export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
  const path = c.req.path.replace(/^\/api/, "");
  if (
    PUBLIC_PATHS.includes(path) ||
    PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    await next();
    return;
  }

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
  await next();
});
