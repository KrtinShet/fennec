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

- [x] ConflictError extends AppError with status 409
- [x] ForbiddenError extends AppError with status 403
- [x] FlowPausedError extends AppError with status 425
- [x] StepTimeoutError extends AppError with status 408
- [x] FlowTimeoutError extends AppError with status 408
- [x] All custom errors in services use the error library, not local definitions

### Error Propagation

- [x] Thread service imports errors from `../lib/errors`
- [x] Flow engine service imports errors from `../lib/errors`
- [x] Flow routes have try/catch on all 13 handlers
- [x] All handlers use handleError() for error responses

### Code Quality

- [x] TypeScript passes with no errors: `pnpm typecheck`
- [x] ESLint passes with no errors: `pnpm lint`
- [x] No new warnings introduced
- [x] Code formatted with Prettier: `pnpm format`

## Test Acceptance

### Test Coverage

- [x] Tests exist for thread lock conflict (409)
- [x] Tests exist for forbidden thread access (403)
- [x] Tests exist for flow paused error (425)
- [x] Tests exist for step timeout (408)
- [x] Tests exist for flow timeout (408)
- [x] Tests verify HTTP status code and error code/message
- [x] All tests pass: `pnpm test`

### Test Quality

- [x] Each test uses realistic inputs and scenarios
- [x] Error message assertions verify clarity and usefulness
- [x] Response body format is consistent across all errors
- [x] No flaky or timeout-dependent tests

## Integration Acceptance

### No Regressions

- [x] All existing tests continue to pass: `pnpm test`
- [x] All existing E2E tests continue to pass: `pnpm test:e2e`
- [x] Manual API testing shows proper status codes
- [x] Frontend error handling works correctly

### Documentation

- [x] Error code documentation updated if new codes introduced
- [x] HTTP status code mapping is clear and accessible
- [x] Error response format is consistent with API spec

## Sign-Off Checklist

- [x] All tasks in tasks.md are completed
- [x] `pnpm build` passes
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes
- [x] `pnpm test` passes with no failures
- [x] Manual testing verifies correct status codes
- [x] No blocking issues remain
- [x] Story is ready for merge
