/**
 * Auth context types and Hono variable helpers.
 *
 * These define the user identity that auth middleware sets on the Hono context,
 * and the role hierarchy used by RBAC enforcement.
 */

/** Roles ordered from least to most privileged. */
export const ROLE_HIERARCHY = ["viewer", "developer", "admin", "owner"] as const;
export type Role = (typeof ROLE_HIERARCHY)[number];

/** The authenticated user identity set on the Hono context by auth middleware. */
export interface AuthUser {
  id: string;
  email: string;
  orgId: string;
  role: Role;
}

/**
 * Hono context variables set by auth middleware.
 * Use with `c.set("user", ...)` / `c.get("user")`.
 */
export type AuthVariables = {
  user: AuthUser;
};

/** Returns the numeric level for a role (higher = more privileged). */
export function roleLevel(role: Role): number {
  return ROLE_HIERARCHY.indexOf(role);
}

/** Returns true if `actual` role meets or exceeds the `required` role. */
export function hasMinRole(actual: Role, required: Role): boolean {
  return roleLevel(actual) >= roleLevel(required);
}
