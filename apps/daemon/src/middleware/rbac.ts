import { createMiddleware } from "hono/factory";
import type { Role, AuthUser } from "./auth-context.js";
import { hasMinRole } from "./auth-context.js";

/**
 * RBAC middleware factory. Returns middleware that checks the authenticated
 * user's role against the required minimum role level.
 *
 * Role hierarchy (least to most privileged): viewer < developer < admin < owner.
 *
 * Must be applied **after** authMiddleware (which sets `c.get("user")`).
 * If no user is set on the context (e.g. in local mode), the request passes
 * through — auth enforcement is the responsibility of `authMiddleware`.
 */
export function requireRole(minimumRole: Role) {
  return createMiddleware(async (c, next) => {
    const user = c.get("user") as AuthUser | undefined;

    // No user set — auth middleware is in local/api-key mode, skip RBAC.
    if (!user) {
      return next();
    }

    if (!hasMinRole(user.role, minimumRole)) {
      return c.json(
        {
          error: `Requires at least '${minimumRole}' role`,
          code: "FORBIDDEN",
          status: 403,
        },
        403,
      );
    }

    return next();
  });
}
