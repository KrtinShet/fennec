import { createMiddleware } from "hono/factory";
import { eq, and } from "drizzle-orm";
import { workspaceMember } from "@fennec/db";
import {
  ROLE_SCOPES,
  type WorkspaceRole,
  type TokenScope,
} from "@fennec/types";
import type { AuthEnv, WorkspaceContext } from "./auth";
import { getDb } from "../lib/db";

/**
 * Middleware factory that enforces workspace-scoped permissions.
 *
 * Extracts workspaceId from route params (`:workspaceId` or `:id` on `/workspaces/:id`),
 * looks up the caller's workspace membership + role, checks if the role grants the
 * required scope, and sets `c.get('workspace')` for downstream handlers.
 *
 * Usage:
 *   app.get("/workspaces/:id", requirePermission("workspace:read"), handler)
 *   app.post("/workspaces/:id/projects", requirePermission("project:write"), handler)
 */
export function requirePermission(scope: TokenScope) {
  return createMiddleware<AuthEnv>(async (c, next) => {
    const userId = c.get("userId");

    // Extract workspaceId from route params — supports both :workspaceId and :id
    const workspaceId = c.req.param("workspaceId") ?? c.req.param("id") ?? null;

    if (!workspaceId) {
      return c.json(
        {
          error: "forbidden",
          message: "Workspace ID is required",
          required: scope,
        },
        403,
      );
    }

    // Check JWT scopes first (API tokens carry explicit scopes)
    const tokenScopes = c.get("scopes");
    if (tokenScopes.includes("admin:*") || tokenScopes.includes(scope)) {
      // Token has the scope directly — still need to verify workspace membership
    }

    // Look up workspace membership and role
    const db = getDb();
    const [member] = await db
      .select({ role: workspaceMember.role })
      .from(workspaceMember)
      .where(
        and(
          eq(workspaceMember.userId, userId),
          eq(workspaceMember.workspaceId, workspaceId),
        ),
      )
      .limit(1);

    if (!member) {
      return c.json(
        {
          error: "forbidden",
          message: "Not a member of this workspace",
          required: scope,
          workspace: workspaceId,
        },
        403,
      );
    }

    const role = member.role as WorkspaceRole;
    const roleScopes = ROLE_SCOPES[role] ?? [];

    // Check if the role grants the required scope
    if (!roleScopes.includes(scope) && !tokenScopes.includes("admin:*")) {
      return c.json(
        {
          error: "forbidden",
          message: `Role '${role}' does not have permission '${scope}'`,
          required: scope,
          workspace: workspaceId,
        },
        403,
      );
    }

    // Set workspace context for downstream handlers
    const workspaceCtx: WorkspaceContext = {
      id: workspaceId,
      role,
      permissions: roleScopes,
    };
    c.set("workspace", workspaceCtx);

    await next();
  });
}
