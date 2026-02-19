# E44-S04 Acceptance Criteria

- [x] All `/api/workspaces/:id/*` routes enforce workspace membership check
- [x] Permission middleware reads scopes from JWT claims or API token record
- [x] Routes declare required permissions declaratively (e.g., `requirePermission('project:write')`)
- [x] 403 response includes `{ error: 'forbidden', required: 'project:write', workspace: '...' }`
- [x] Workspace context (id, role, permissions) is available on the request context for route handlers
