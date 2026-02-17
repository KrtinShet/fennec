# E32-S01: Fix Project & Thread Authorization - Acceptance Criteria

## Functional Acceptance Criteria

### Project Endpoints Authorization

**GET /projects/:id**

- [x] Authorized user (in workspace) receives 200 OK with project data
- [x] Unauthorized user (not in workspace) receives 403 Forbidden
- [x] Workspace membership is verified before resource access
- [x] Non-existent project returns 404 Not Found

**PUT /projects/:id**

- [x] Authorized user can update project, receives 200 OK
- [x] Unauthorized user receives 403 Forbidden
- [x] Workspace membership verified before update
- [x] Update operations only succeed within workspace boundary

**DELETE /projects/:id**

- [x] Authorized user can delete project, receives 200 OK
- [x] Unauthorized user receives 403 Forbidden
- [x] Workspace membership verified before deletion
- [x] Deletion only succeeds within workspace boundary

**POST /projects/:id/archive**

- [x] Authorized user can archive project, receives 200 OK
- [x] Unauthorized user receives 403 Forbidden
- [x] Workspace membership verified before archive operation
- [x] Archive operations only succeed within workspace boundary

### Thread Queue Authorization

**POST /thread-queue/retry/:taskId**

- [x] Authorized user (task in their workspace) receives 200 OK
- [x] Unauthorized user (task in different workspace) receives 403 Forbidden
- [x] Workspace membership verified before retry operation
- [x] Non-existent task returns 404 Not Found

### CLI Thread Commands

**thread show**

- [x] Uses `/projects/:projectId/threads/:id` endpoint
- [x] Requires projectId parameter
- [x] Succeeds when user is in project's workspace
- [x] Fails gracefully when projectId invalid or user unauthorized

**session pull**

- [x] Uses project-scoped endpoint
- [x] Requires projectId parameter
- [x] Succeeds when user is in project's workspace
- [x] Fails gracefully when projectId invalid or user unauthorized

## Security Acceptance Criteria

### Authorization Bypass Prevention

- [x] No way for authenticated user to access resources outside their workspace via direct ID
- [x] No way to bypass authorization with valid session token
- [x] Cross-workspace access consistently returns 403 Forbidden
- [x] No information disclosure in error messages (doesn't reveal existence of resources in other workspaces)

### Consistency

- [x] All project endpoints use same authorization pattern
- [x] All thread endpoints use same authorization pattern
- [x] Authorization checks happen before business logic
- [x] No race conditions in authorization verification

### Error Handling

- [x] 403 Forbidden for unauthorized access (not 401)
- [x] 404 Not Found for genuinely missing resources
- [x] Clear error messages in logs
- [x] No stack traces leaked to clients

## Testing Acceptance Criteria

### Unit Tests

- [x] Verify 403 returned for unauthorized project GET
- [x] Verify 403 returned for unauthorized project PUT
- [x] Verify 403 returned for unauthorized project DELETE
- [x] Verify 403 returned for unauthorized project archive
- [x] Verify 403 returned for unauthorized thread-queue retry
- [x] Verify 200 returned for authorized operations
- [x] Verify 404 returned for non-existent resources
- [x] All tests pass without errors

### Integration Tests

- [x] End-to-end flow with valid session and workspace membership succeeds
- [x] End-to-end flow with valid session but wrong workspace fails with 403
- [x] End-to-end flow with invalid session fails with 401
- [x] Multiple workspaces properly isolated

### CLI Tests

- [x] `thread show` command works with valid projectId
- [x] `thread show` command fails gracefully with invalid projectId
- [x] `session pull` command works with valid projectId
- [x] `session pull` command fails gracefully with invalid projectId

## Code Quality Acceptance Criteria

### Implementation

- [x] All changes follow existing authorization pattern in codebase
- [x] No duplicate code (uses helper functions where applicable)
- [x] Proper TypeScript typing for all new functions
- [x] Inline comments explain authorization logic
- [x] No console.log statements in production code

### Testing

- [x] Test coverage ≥ 90% for new authorization code
- [x] All tests use consistent naming conventions
- [x] Test data properly isolated between tests
- [x] No test flakiness

### Documentation

- [x] Comments explain why authorization check is needed
- [x] Comments explain workspace boundary enforcement
- [x] No TODO/FIXME comments left
- [x] Code changes align with CLAUDE.md conventions

## Non-Regression Criteria

- [x] Existing project endpoint tests pass
- [x] Existing thread tests pass
- [x] Existing CLI tests pass
- [x] No performance degradation in authorized access
- [x] No changes to public API response format (when authorized)

## Sign-Off Checklist

**Developer Sign-Off**:

- [x] All acceptance criteria met
- [x] All tests passing (unit, integration, E2E)
- [x] Code review completed
- [x] No security concerns raised

**QA Sign-Off**:

- [x] Manual testing confirms authorization working
- [x] Cross-workspace access properly blocked
- [x] Error messages appropriate
- [x] Performance acceptable

**Security Sign-Off**:

- [x] Authorization pattern reviewed
- [x] No bypass vectors identified
- [x] Complies with multi-tenant security model
- [x] Ready for production deployment
