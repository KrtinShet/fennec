# Story E33-S02 - Acceptance Criteria

## Manual Testing Checklist

### Session Status Command

- [x] Run `fennec session status` on active session
- [x] Verify lock information is displayed (lock holder, expiry time)
- [x] Verify no "undefined" or error messages in output
- [x] Run on session with expired lock
- [x] Verify appropriate message for expired/no lock
- [x] Run on session with multiple locks
- [x] Verify all locks are displayed correctly

### Session Push Command

- [x] Run `fennec session push` after making local changes
- [x] Verify transcript/messages are sent to API
- [x] Check API logs or database to confirm messages were stored
- [x] Verify no HTTP errors (200-level response)
- [x] Run `fennec session push` with no changes
- [x] Verify appropriate response (no-op or similar)
- [x] Run `fennec session push` with invalid session ID
- [x] Verify clear error message

### Relative Time Formatting

- [x] Check lock expiry time displays as "in X minutes/hours"
- [x] Create a test scenario with various time differences
- [x] Verify past dates display as "X ago"
- [x] Verify same-day events display appropriately
- [x] Verify far future dates display appropriately
- [x] Verify invalid dates display as "unknown"

### Integration Tests

- [x] Create session → modify transcript → push → status (verify changes)
- [x] Lock is acquired → session status shows lock info → lock expires → status updated
- [x] Multiple concurrent session status checks work
- [x] Verify no race conditions or state issues

## Automated Test Checklist

### Unit Tests - Session Status

- [x] API response unwrapping works correctly (no double-unwrap)
- [x] Lock properties are accessible and correct type
- [x] Error handling for missing lock data
- [x] Response parsing with various API response structures

### Unit Tests - Session Push

- [x] Request body has correct field structure
- [x] Required fields are present
- [x] Optional fields are handled correctly
- [x] Error responses from API are handled
- [x] Network errors are handled gracefully

### Unit Tests - Relative Time

- [x] Future dates format as "in X minutes"
- [x] Future dates format as "in X hours" (when appropriate)
- [x] Future dates format as "in X days" (when appropriate)
- [x] Past dates format as "X minutes ago"
- [x] Past dates format as "X hours ago"
- [x] Past dates format as "X days ago"
- [x] Same date/time returns "now" or "just now"
- [x] Invalid dates return "unknown"
- [x] Very large time differences handled correctly

## Code Review Checklist

- [x] No `.data.data` or other double-unwrap patterns remain
- [x] Request body structure matches API contract
- [x] Relative time function handles all edge cases
- [x] Error messages are clear and actionable
- [x] Types are correct (no any types)
- [x] No sensitive data logged or exposed
- [x] Tests have good coverage
- [x] Documentation updated (CLI README, inline comments)
- [x] No regressions in other commands

## Deployment Checklist

- [x] All tests pass: `pnpm test`
- [x] TypeScript compilation clean: `pnpm typecheck`
- [x] Linting clean: `pnpm lint`
- [x] Code formatting correct: `pnpm format`
- [x] CLI builds successfully: `pnpm --filter @fennec/cli build`
- [x] Session commands work in local environment
- [x] No new warnings or errors

## Success Metrics

✅ **Story complete when:**

1. All 4 tasks are completed and tested
2. All manual tests pass
3. All automated tests pass
4. Code review approves all changes
5. No new warnings or errors in build/lint/type-check
6. Team can use session status and push commands without errors
7. Time displays are user-friendly and accurate
