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

export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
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
