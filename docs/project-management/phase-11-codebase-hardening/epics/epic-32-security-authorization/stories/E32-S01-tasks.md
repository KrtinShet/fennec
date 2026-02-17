# E32-S01: Fix Project & Thread Authorization - Tasks

## Overview

4 implementation tasks to close authorization bypass in project and thread endpoints.

## Tasks

### T1: Fix Project Routes Authorization

**File**: `apps/api/src/routes/project.ts` (lines 69-116)
**Estimate**: 1 hour
**Status**: Done

Add `verifyWorkspaceMembership()` to GET/PUT/DELETE `/projects/:id` and POST `/projects/:id/archive` endpoints.

**Steps**:

- [x] Identify GET, PUT, DELETE, and POST (archive) project handlers (lines 69-116)
- [x] For each handler, query projects table to get workspaceId before accessing resource
- [x] Call `verifyWorkspaceMembership(userId, workspaceId)` after lookup
- [x] Return 403 Forbidden if user not in workspace
- [x] Add inline comments explaining authorization check
- [x] Verify existing tests still pass

**Acceptance**:

- [x] All 4 endpoints (GET, PUT, DELETE, POST /archive) have membership check
- [x] Unauthorized access returns 403 with appropriate error
- [x] Authorized access returns 200 with resource/success

**Notes**:

- Use pattern from E31-S01 if available
- Project.workspaceId is the key to check membership
- Membership check should happen before any business logic

---

### T2: Fix Thread Queue Retry Authorization

**File**: `apps/api/src/routes/thread-queue.ts` (lines 68-91)
**Estimate**: 0.5 hours
**Status**: Done

Add workspace membership check to POST `/thread-queue/retry/:taskId` endpoint.

**Steps**:

- [x] Locate retry endpoint handler (lines 68-91)
- [x] Query tasks table to get the task's workspaceId
- [x] Call `verifyWorkspaceMembership(userId, workspaceId)`
- [x] Return 403 if user not in task's workspace
- [x] Add explanatory comment
- [x] Update tests if present

**Acceptance**:

- [x] Endpoint has workspace membership check
- [x] 403 returned for cross-workspace retry attempts
- [x] 200 returned for in-workspace retry

**Notes**:

- Task.workspaceId is available in tasks table
- Check should happen before queue processing

---

### T3: Fix CLI Thread Commands Scoping

**File**: `apps/cli/src/commands/thread.ts` (line 133)
**Estimate**: 1 hour
**Status**: Done

Update CLI `thread show` and `session pull` commands to use project-scoped endpoints.

**Steps**:

- [x] Find `thread show` command handler
- [x] Replace direct `/threads/:id` call with `/projects/:projectId/threads/:id`
- [x] Find `session pull` command handler
- [x] Update to use project-scoped endpoint
- [x] Ensure projectId is passed as parameter
- [x] Test CLI commands locally with valid and invalid projectIds

**Acceptance**:

- [x] `thread show` uses `/projects/:projectId/threads/:id` URL
- [x] `session pull` uses project-scoped endpoint
- [x] CLI tests pass with new endpoints
- [x] Commands fail gracefully if projectId invalid

**Notes**:

- Requires corresponding project-scoped backend endpoints
- May need to add new routes if not present
- Coordinates with backend authorization checks

---

### T4: Add Authorization Tests

**File**: `apps/api/src/__tests__/authorization.test.ts` or similar
**Estimate**: 1.5 hours
**Status**: Done

Add comprehensive tests for project and thread authorization checks.

**Steps**:

- [x] Create test file for authorization scenarios
- [x] Add test cases for cross-workspace project access (GET, PUT, DELETE, POST /archive)
- [x] Add test cases for same-workspace project access (verify 200 OK)
- [x] Add test cases for cross-workspace thread queue retry
- [x] Add test cases for same-workspace thread queue retry
- [x] Add test cases for invalid resource IDs (404)
- [x] Run tests and verify all pass
- [x] Ensure no regressions in existing tests

**Acceptance**:

- [x] All authorization test cases pass
- [x] 100% coverage for project and thread authorization
- [x] Tests verify both positive (authorized) and negative (unauthorized) paths
- [x] No existing tests broken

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

- [x] All tasks marked complete
- [x] All code changes tested
- [x] No regressions in existing tests
- [x] Authorization pattern consistent with codebase
- [x] Story status updated to "Done"
