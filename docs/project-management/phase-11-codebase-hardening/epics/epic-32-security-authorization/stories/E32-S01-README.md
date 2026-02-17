# E32-S01: Fix Project & Thread Authorization

**Status**: Not Started
**Sprint**: Sprint 17
**Estimate**: 4 hours
**Days**: Week 33 Days 1-3

## Story Summary

Add workspace membership checks to all project and thread endpoints that currently allow any authenticated user to access any resource by ID. This prevents authorization bypass where users can access projects/threads in workspaces they don't belong to.

## Problem Statement

The API currently allows any authenticated user to:

- GET/PUT/DELETE any project by ID without verifying workspace membership
- Retry thread queue tasks across workspaces
- Access threads via CLI commands without project-scoping

This violates the core multi-tenant security model where resources must be isolated by workspace.

## Goals

- Add `verifyWorkspaceMembership()` check to all project endpoints
- Add workspace lookup and verification to thread queue operations
- Scope CLI thread commands to specific projects
- Ensure 403 Forbidden returned for cross-workspace access attempts

## Acceptance Criteria

- [ ] GET /projects/:id returns 403 if user not in workspace
- [ ] PUT /projects/:id returns 403 if user not in workspace
- [ ] DELETE /projects/:id returns 403 if user not in workspace
- [ ] POST /projects/:id/archive returns 403 if user not in workspace
- [ ] POST /thread-queue/retry/:taskId returns 403 if user not in task's workspace
- [ ] CLI `thread show` uses `/projects/:projectId/threads/:id` endpoint
- [ ] CLI `session pull` uses project-scoped endpoint
- [ ] All authorization tests pass
- [ ] No regression in valid access patterns

## Technical Details

### Files to Modify

1. **apps/api/src/routes/project.ts** (lines 69-116)
   - Add `verifyWorkspaceMembership()` to project routes
   - Look up project's workspaceId before returning 403

2. **apps/api/src/routes/thread-queue.ts** (lines 68-91)
   - Add workspace membership check to retry endpoint
   - Look up task's workspaceId first

3. **apps/cli/src/commands/thread.ts** (line 133)
   - Update `thread show` to use `/projects/:projectId/threads/:id`
   - Update `session pull` to use project-scoped endpoint

### Implementation Pattern

Use existing `verifyWorkspaceMembership()` middleware pattern:

```typescript
// Lookup resource to get workspaceId
const resource = await db.query.resources.findFirst({
  where: eq(resources.id, resourceId),
});
if (!resource) return ctx.json({ error: "Not found" }, 404);

// Verify user is in that workspace
const membership = await verifyWorkspaceMembership(
  userId,
  resource.workspaceId,
  ctx,
);
if (!membership) return ctx.json({ error: "Forbidden" }, 403);

// Proceed with operation
```

## Related Issues

- Authorization Audit findings: all project and thread endpoints
- Multi-tenant isolation: workspace boundary enforcement
- Security compliance: principle of least privilege

## Testing Strategy

- Unit tests verify 403 returned for cross-workspace access
- Unit tests verify 200 returned for in-workspace access
- Integration tests confirm authorization flow end-to-end
- CLI tests verify project-scoped endpoints used

## Notes

- Similar to E31-S01 authorization pattern
- Reuse existing verification helpers where possible
- Update route types if workspaceId context added
- No database schema changes needed
