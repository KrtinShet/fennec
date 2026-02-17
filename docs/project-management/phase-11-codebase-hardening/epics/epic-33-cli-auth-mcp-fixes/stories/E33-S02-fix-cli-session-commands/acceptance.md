# Story E33-S02 - Acceptance Criteria

## Manual Testing Checklist

### Session Status Command

- [ ] Run `fennec session status` on active session
- [ ] Verify lock information is displayed (lock holder, expiry time)
- [ ] Verify no "undefined" or error messages in output
- [ ] Run on session with expired lock
- [ ] Verify appropriate message for expired/no lock
- [ ] Run on session with multiple locks
- [ ] Verify all locks are displayed correctly

### Session Push Command

- [ ] Run `fennec session push` after making local changes
- [ ] Verify transcript/messages are sent to API
- [ ] Check API logs or database to confirm messages were stored
- [ ] Verify no HTTP errors (200-level response)
- [ ] Run `fennec session push` with no changes
- [ ] Verify appropriate response (no-op or similar)
- [ ] Run `fennec session push` with invalid session ID
- [ ] Verify clear error message

### Relative Time Formatting

- [ ] Check lock expiry time displays as "in X minutes/hours"
- [ ] Create a test scenario with various time differences
- [ ] Verify past dates display as "X ago"
- [ ] Verify same-day events display appropriately
- [ ] Verify far future dates display appropriately
- [ ] Verify invalid dates display as "unknown"

### Integration Tests

- [ ] Create session → modify transcript → push → status (verify changes)
- [ ] Lock is acquired → session status shows lock info → lock expires → status updated
- [ ] Multiple concurrent session status checks work
- [ ] Verify no race conditions or state issues

## Automated Test Checklist

### Unit Tests - Session Status

- [ ] API response unwrapping works correctly (no double-unwrap)
- [ ] Lock properties are accessible and correct type
- [ ] Error handling for missing lock data
- [ ] Response parsing with various API response structures

### Unit Tests - Session Push

- [ ] Request body has correct field structure
- [ ] Required fields are present
- [ ] Optional fields are handled correctly
- [ ] Error responses from API are handled
- [ ] Network errors are handled gracefully

### Unit Tests - Relative Time

- [ ] Future dates format as "in X minutes"
- [ ] Future dates format as "in X hours" (when appropriate)
- [ ] Future dates format as "in X days" (when appropriate)
- [ ] Past dates format as "X minutes ago"
- [ ] Past dates format as "X hours ago"
- [ ] Past dates format as "X days ago"
- [ ] Same date/time returns "now" or "just now"
- [ ] Invalid dates return "unknown"
- [ ] Very large time differences handled correctly

## Code Review Checklist

- [ ] No `.data.data` or other double-unwrap patterns remain
- [ ] Request body structure matches API contract
- [ ] Relative time function handles all edge cases
- [ ] Error messages are clear and actionable
- [ ] Types are correct (no any types)
- [ ] No sensitive data logged or exposed
- [ ] Tests have good coverage
- [ ] Documentation updated (CLI README, inline comments)
- [ ] No regressions in other commands

## Deployment Checklist

- [ ] All tests pass: `pnpm test`
- [ ] TypeScript compilation clean: `pnpm typecheck`
- [ ] Linting clean: `pnpm lint`
- [ ] Code formatting correct: `pnpm format`
- [ ] CLI builds successfully: `pnpm --filter @fennec/cli build`
- [ ] Session commands work in local environment
- [ ] No new warnings or errors

## Success Metrics

✅ **Story complete when:**

1. All 4 tasks are completed and tested
2. All manual tests pass
3. All automated tests pass
4. Code review approves all changes
5. No new warnings or errors in build/lint/type-check
6. Team can use session status and push commands without errors
7. Time displays are user-friendly and accurate
