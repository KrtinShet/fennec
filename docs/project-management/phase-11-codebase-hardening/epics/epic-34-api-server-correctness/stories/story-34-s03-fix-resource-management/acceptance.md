# E34-S03 Acceptance Criteria

## Functional Acceptance

### Flow Timeout Timers Are Properly Cleaned Up

- **Scenario 1**: Flow completes successfully before timeout
  - **Expected**: Timer is cleared; no hanging timers in memory
  - **Verification**: Monitor process timers, confirm stable count after repeated flows

- **Scenario 2**: Flow errors before timeout
  - **Expected**: Timer is still cleared in finally block
  - **Verification**: Error doesn't leave lingering timers

- **Scenario 3**: Long-running flow with repeated executions
  - **Expected**: Process memory remains stable; no resource exhaustion
  - **Verification**: Memory profiler shows no growing timers

### Webhook Operations Return Proper 404 Errors

- **Scenario 1**: Get webhook mapping for non-existent ID
  - **Expected**: HTTP 404 with NotFoundError message
  - **Verification**:
    ```bash
    curl -X GET http://localhost:3001/api/webhook-mappings/nonexistent \
      -H "Authorization: Bearer <token>" \
      # Should return 404, not 500 or undefined
    ```

- **Scenario 2**: Delete webhook mapping for non-existent ID
  - **Expected**: HTTP 404, not silent success
  - **Verification**:
    ```bash
    curl -X DELETE http://localhost:3001/api/webhook-mappings/nonexistent \
      -H "Authorization: Bearer <token>" \
      # Should return 404, not 200/204
    ```

## Technical Acceptance

### Resource Cleanup

- [ ] Flow timeout timers are always cleared when flow completes
- [ ] Finally block executes in all paths (success, error, early return)
- [ ] No dangling setTimeout timers accumulate over time
- [ ] Memory usage is stable during long-running scenarios

### Null Safety

- [ ] Webhook mapping queries always check for null
- [ ] Webhook delete operations verify result count
- [ ] No undefined values propagate through the codebase
- [ ] All null checks are defensive (not just trusting DB)

### Code Quality

- [ ] TypeScript passes with no errors: `pnpm typecheck`
- [ ] ESLint passes with no errors: `pnpm lint`
- [ ] No new warnings introduced
- [ ] Code formatted with Prettier: `pnpm format`

### Error Handling

- [ ] NotFoundError (404) thrown for missing webhooks
- [ ] All webhook operations validate existence
- [ ] Error messages are clear and actionable
- [ ] Error responses follow standard format

## Test Acceptance

### Test Coverage

- [ ] Timer cleanup tests for successful flow completion
- [ ] Timer cleanup tests for flow errors
- [ ] Timer cleanup tests for early returns
- [ ] Webhook mapping null check tests
- [ ] Webhook delete verification tests
- [ ] Memory stability tests over repeated operations
- [ ] All tests pass: `pnpm test`

### Test Quality

- [ ] Tests verify actual resource cleanup (not just code paths)
- [ ] Tests measure memory/timer accumulation
- [ ] Tests cover both success and failure scenarios
- [ ] No flaky or timing-dependent tests

### Performance Testing

- [ ] Memory usage test: 1000 flows executed, memory stable
- [ ] Timer count test: Monitor timer count, verify no growth
- [ ] Load test: Repeated webhook operations don't cause leaks

## Integration Acceptance

### No Regressions

- [ ] All existing tests continue to pass: `pnpm test`
- [ ] All existing E2E tests continue to pass: `pnpm test:e2e`
- [ ] Manual testing shows no new issues
- [ ] Frontend continues to work correctly

### System Stability

- [ ] API process memory usage is stable over time
- [ ] Long-running environments show no resource exhaustion
- [ ] CPU usage from timers is minimal
- [ ] Database connections are properly managed

### Monitoring

- [ ] Metrics show no resource growth over time
- [ ] Error rates for webhook operations are appropriate
- [ ] Timer count remains constant (not cumulative)

## Sign-Off Checklist

- [ ] All tasks in tasks.md are completed
- [ ] `pnpm build` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes with no failures
- [ ] Manual testing verifies resource cleanup
- [ ] Memory profiler shows no leaks
- [ ] Webhook operations return proper 404 errors
- [ ] No blocking issues remain
- [ ] Story is ready for merge
