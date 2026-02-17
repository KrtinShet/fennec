# E32-S01: Fix Project & Thread Authorization - Acceptance Criteria

## Functional Acceptance Criteria

### Project Endpoints Authorization

**GET /projects/:id**

- [ ] Authorized user (in workspace) receives 200 OK with project data
- [ ] Unauthorized user (not in workspace) receives 403 Forbidden
- [ ] Workspace membership is verified before resource access
- [ ] Non-existent project returns 404 Not Found

**PUT /projects/:id**

- [ ] Authorized user can update project, receives 200 OK
- [ ] Unauthorized user receives 403 Forbidden
- [ ] Workspace membership verified before update
- [ ] Update operations only succeed within workspace boundary

**DELETE /projects/:id**

- [ ] Authorized user can delete project, receives 200 OK
- [ ] Unauthorized user receives 403 Forbidden
- [ ] Workspace membership verified before deletion
- [ ] Deletion only succeeds within workspace boundary

**POST /projects/:id/archive**

- [ ] Authorized user can archive project, receives 200 OK
- [ ] Unauthorized user receives 403 Forbidden
- [ ] Workspace membership verified before archive operation
- [ ] Archive operations only succeed within workspace boundary

### Thread Queue Authorization

**POST /thread-queue/retry/:taskId**

- [ ] Authorized user (task in their workspace) receives 200 OK
- [ ] Unauthorized user (task in different workspace) receives 403 Forbidden
- [ ] Workspace membership verified before retry operation
- [ ] Non-existent task returns 404 Not Found

### CLI Thread Commands

**thread show**

- [ ] Uses `/projects/:projectId/threads/:id` endpoint
- [ ] Requires projectId parameter
- [ ] Succeeds when user is in project's workspace
- [ ] Fails gracefully when projectId invalid or user unauthorized

**session pull**

- [ ] Uses project-scoped endpoint
- [ ] Requires projectId parameter
- [ ] Succeeds when user is in project's workspace
- [ ] Fails gracefully when projectId invalid or user unauthorized

## Security Acceptance Criteria

### Authorization Bypass Prevention

- [ ] No way for authenticated user to access resources outside their workspace via direct ID
- [ ] No way to bypass authorization with valid session token
- [ ] Cross-workspace access consistently returns 403 Forbidden
- [ ] No information disclosure in error messages (doesn't reveal existence of resources in other workspaces)

### Consistency

- [ ] All project endpoints use same authorization pattern
- [ ] All thread endpoints use same authorization pattern
- [ ] Authorization checks happen before business logic
- [ ] No race conditions in authorization verification

### Error Handling

- [ ] 403 Forbidden for unauthorized access (not 401)
- [ ] 404 Not Found for genuinely missing resources
- [ ] Clear error messages in logs
- [ ] No stack traces leaked to clients

## Testing Acceptance Criteria

### Unit Tests

- [ ] Verify 403 returned for unauthorized project GET
- [ ] Verify 403 returned for unauthorized project PUT
- [ ] Verify 403 returned for unauthorized project DELETE
- [ ] Verify 403 returned for unauthorized project archive
- [ ] Verify 403 returned for unauthorized thread-queue retry
- [ ] Verify 200 returned for authorized operations
- [ ] Verify 404 returned for non-existent resources
- [ ] All tests pass without errors

### Integration Tests

- [ ] End-to-end flow with valid session and workspace membership succeeds
- [ ] End-to-end flow with valid session but wrong workspace fails with 403
- [ ] End-to-end flow with invalid session fails with 401
- [ ] Multiple workspaces properly isolated

### CLI Tests

- [ ] `thread show` command works with valid projectId
- [ ] `thread show` command fails gracefully with invalid projectId
- [ ] `session pull` command works with valid projectId
- [ ] `session pull` command fails gracefully with invalid projectId

## Code Quality Acceptance Criteria

### Implementation

- [ ] All changes follow existing authorization pattern in codebase
- [ ] No duplicate code (uses helper functions where applicable)
- [ ] Proper TypeScript typing for all new functions
- [ ] Inline comments explain authorization logic
- [ ] No console.log statements in production code

### Testing

- [ ] Test coverage ≥ 90% for new authorization code
- [ ] All tests use consistent naming conventions
- [ ] Test data properly isolated between tests
- [ ] No test flakiness

### Documentation

- [ ] Comments explain why authorization check is needed
- [ ] Comments explain workspace boundary enforcement
- [ ] No TODO/FIXME comments left
- [ ] Code changes align with CLAUDE.md conventions

## Non-Regression Criteria

- [ ] Existing project endpoint tests pass
- [ ] Existing thread tests pass
- [ ] Existing CLI tests pass
- [ ] No performance degradation in authorized access
- [ ] No changes to public API response format (when authorized)

## Sign-Off Checklist

**Developer Sign-Off**:

- [ ] All acceptance criteria met
- [ ] All tests passing (unit, integration, E2E)
- [ ] Code review completed
- [ ] No security concerns raised

**QA Sign-Off**:

- [ ] Manual testing confirms authorization working
- [ ] Cross-workspace access properly blocked
- [ ] Error messages appropriate
- [ ] Performance acceptable

**Security Sign-Off**:

- [ ] Authorization pattern reviewed
- [ ] No bypass vectors identified
- [ ] Complies with multi-tenant security model
- [ ] Ready for production deployment
