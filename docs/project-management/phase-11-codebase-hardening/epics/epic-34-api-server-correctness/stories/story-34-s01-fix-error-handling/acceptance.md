# E34-S01 Acceptance Criteria

## Functional Acceptance

### Lock Conflicts Return 409

- **Scenario**: When attempting to acquire a lock on a thread that's already locked
- **Expected**: HTTP 409 Conflict response with code `THREAD_LOCKED`
- **Verification**:
  ```bash
  curl -X POST http://localhost:3001/api/threads/lock \
    -H "Authorization: Bearer <token>" \
    -H "Content-Type: application/json" \
    -d '{"threadId":"already-locked"}' \
    # Should return 409, not 500
  ```

### Forbidden Access Returns 403

- **Scenario**: When accessing a thread without permission
- **Expected**: HTTP 403 Forbidden response with code `FORBIDDEN`
- **Verification**:
  ```bash
  curl -X GET http://localhost:3001/api/threads/other-workspace-thread \
    -H "Authorization: Bearer <user-token>" \
    # Should return 403, not 500
  ```

### Flow Errors Return Appropriate Status Codes

- **Flow Paused (425)**: Attempting to step a paused flow

  ```bash
  curl -X POST http://localhost:3001/api/flows/flow-id/step \
    -H "Authorization: Bearer <token>" \
    # Should return 425 Too Early, not 500
  ```

- **Timeout (408)**: Step or flow timeout occurs
  ```bash
  # Flow timeout during long-running operation
  # Should return 408 Request Timeout, not 500
  ```

### No Custom Errors Return 500

- **Acceptance**: All explicitly thrown errors (ConflictError, ForbiddenError, FlowPausedError, etc.) return their designated status code, never 500
- **Verification**: Review flow routes and thread service - confirm no 500 responses for known error conditions

## Technical Acceptance

### Error Class Hierarchy

- [ ] ConflictError extends AppError with status 409
- [ ] ForbiddenError extends AppError with status 403
- [ ] FlowPausedError extends AppError with status 425
- [ ] StepTimeoutError extends AppError with status 408
- [ ] FlowTimeoutError extends AppError with status 408
- [ ] All custom errors in services use the error library, not local definitions

### Error Propagation

- [ ] Thread service imports errors from `../lib/errors`
- [ ] Flow engine service imports errors from `../lib/errors`
- [ ] Flow routes have try/catch on all 13 handlers
- [ ] All handlers use handleError() for error responses

### Code Quality

- [ ] TypeScript passes with no errors: `pnpm typecheck`
- [ ] ESLint passes with no errors: `pnpm lint`
- [ ] No new warnings introduced
- [ ] Code formatted with Prettier: `pnpm format`

## Test Acceptance

### Test Coverage

- [ ] Tests exist for thread lock conflict (409)
- [ ] Tests exist for forbidden thread access (403)
- [ ] Tests exist for flow paused error (425)
- [ ] Tests exist for step timeout (408)
- [ ] Tests exist for flow timeout (408)
- [ ] Tests verify HTTP status code and error code/message
- [ ] All tests pass: `pnpm test`

### Test Quality

- [ ] Each test uses realistic inputs and scenarios
- [ ] Error message assertions verify clarity and usefulness
- [ ] Response body format is consistent across all errors
- [ ] No flaky or timeout-dependent tests

## Integration Acceptance

### No Regressions

- [ ] All existing tests continue to pass: `pnpm test`
- [ ] All existing E2E tests continue to pass: `pnpm test:e2e`
- [ ] Manual API testing shows proper status codes
- [ ] Frontend error handling works correctly

### Documentation

- [ ] Error code documentation updated if new codes introduced
- [ ] HTTP status code mapping is clear and accessible
- [ ] Error response format is consistent with API spec

## Sign-Off Checklist

- [ ] All tasks in tasks.md are completed
- [ ] `pnpm build` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes with no failures
- [ ] Manual testing verifies correct status codes
- [ ] No blocking issues remain
- [ ] Story is ready for merge
