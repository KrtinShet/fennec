# E32-S01: Fix Project & Thread Authorization - Tasks

## Overview

4 implementation tasks to close authorization bypass in project and thread endpoints.

## Tasks

### T1: Fix Project Routes Authorization

**File**: `apps/api/src/routes/project.ts` (lines 69-116)
**Estimate**: 1 hour
**Status**: Not Started

Add `verifyWorkspaceMembership()` to GET/PUT/DELETE `/projects/:id` and POST `/projects/:id/archive` endpoints.

**Steps**:

- [ ] Identify GET, PUT, DELETE, and POST (archive) project handlers (lines 69-116)
- [ ] For each handler, query projects table to get workspaceId before accessing resource
- [ ] Call `verifyWorkspaceMembership(userId, workspaceId)` after lookup
- [ ] Return 403 Forbidden if user not in workspace
- [ ] Add inline comments explaining authorization check
- [ ] Verify existing tests still pass

**Acceptance**:

- [ ] All 4 endpoints (GET, PUT, DELETE, POST /archive) have membership check
- [ ] Unauthorized access returns 403 with appropriate error
- [ ] Authorized access returns 200 with resource/success

**Notes**:

- Use pattern from E31-S01 if available
- Project.workspaceId is the key to check membership
- Membership check should happen before any business logic

---

### T2: Fix Thread Queue Retry Authorization

**File**: `apps/api/src/routes/thread-queue.ts` (lines 68-91)
**Estimate**: 0.5 hours
**Status**: Not Started

Add workspace membership check to POST `/thread-queue/retry/:taskId` endpoint.

**Steps**:

- [ ] Locate retry endpoint handler (lines 68-91)
- [ ] Query tasks table to get the task's workspaceId
- [ ] Call `verifyWorkspaceMembership(userId, workspaceId)`
- [ ] Return 403 if user not in task's workspace
- [ ] Add explanatory comment
- [ ] Update tests if present

**Acceptance**:

- [ ] Endpoint has workspace membership check
- [ ] 403 returned for cross-workspace retry attempts
- [ ] 200 returned for in-workspace retry

**Notes**:

- Task.workspaceId is available in tasks table
- Check should happen before queue processing

---

### T3: Fix CLI Thread Commands Scoping

**File**: `apps/cli/src/commands/thread.ts` (line 133)
**Estimate**: 1 hour
**Status**: Not Started

Update CLI `thread show` and `session pull` commands to use project-scoped endpoints.

**Steps**:

- [ ] Find `thread show` command handler
- [ ] Replace direct `/threads/:id` call with `/projects/:projectId/threads/:id`
- [ ] Find `session pull` command handler
- [ ] Update to use project-scoped endpoint
- [ ] Ensure projectId is passed as parameter
- [ ] Test CLI commands locally with valid and invalid projectIds

**Acceptance**:

- [ ] `thread show` uses `/projects/:projectId/threads/:id` URL
- [ ] `session pull` uses project-scoped endpoint
- [ ] CLI tests pass with new endpoints
- [ ] Commands fail gracefully if projectId invalid

**Notes**:

- Requires corresponding project-scoped backend endpoints
- May need to add new routes if not present
- Coordinates with backend authorization checks

---

### T4: Add Authorization Tests

**File**: `apps/api/src/__tests__/authorization.test.ts` or similar
**Estimate**: 1.5 hours
**Status**: Not Started

Add comprehensive tests for project and thread authorization checks.

**Steps**:

- [ ] Create test file for authorization scenarios
- [ ] Add test cases for cross-workspace project access (GET, PUT, DELETE, POST /archive)
- [ ] Add test cases for same-workspace project access (verify 200 OK)
- [ ] Add test cases for cross-workspace thread queue retry
- [ ] Add test cases for same-workspace thread queue retry
- [ ] Add test cases for invalid resource IDs (404)
- [ ] Run tests and verify all pass
- [ ] Ensure no regressions in existing tests

**Acceptance**:

- [ ] All authorization test cases pass
- [ ] 100% coverage for project and thread authorization
- [ ] Tests verify both positive (authorized) and negative (unauthorized) paths
- [ ] No existing tests broken

**Test Scenarios**:

```
GET /projects/:id (unauthorized) → 403
GET /projects/:id (authorized) → 200
PUT /projects/:id (unauthorized) → 403
PUT /projects/:id (authorized) → 200
DELETE /projects/:id (unauthorized) → 403
DELETE /projects/:id (authorized) → 200
POST /projects/:id/archive (unauthorized) → 403
POST /projects/:id/archive (authorized) → 200
POST /thread-queue/retry/:taskId (unauthorized) → 403
POST /thread-queue/retry/:taskId (authorized) → 200
```

---

## Summary

| Task                       | Estimate | Priority |
| -------------------------- | -------- | -------- |
| T1: Fix Project Routes     | 1h       | High     |
| T2: Fix Thread Queue Retry | 0.5h     | High     |
| T3: Fix CLI Commands       | 1h       | Medium   |
| T4: Add Tests              | 1.5h     | High     |
| **Total**                  | **4h**   |          |

## Completion Checklist

- [ ] All tasks marked complete
- [ ] All code changes tested
- [ ] No regressions in existing tests
- [ ] Authorization pattern consistent with codebase
- [ ] Story status updated to "Done"
