# E44-S04 Tasks

- [x] Define permission model: `workspace:read`, `workspace:write`, `workspace:admin`, `project:*`, `thread:*`, `task:*`
- [x] Add `workspace_members` role column (owner, admin, member, viewer) to Drizzle schema
- [x] Implement `requirePermission(scope)` middleware factory in `apps/api/src/middleware/`
- [x] Wire `requirePermission` into all existing route groups with appropriate scopes
- [x] Return 403 Forbidden with structured error body when permission check fails
- [x] Add workspace context to request object (`c.get('workspace')`) for downstream route handlers
