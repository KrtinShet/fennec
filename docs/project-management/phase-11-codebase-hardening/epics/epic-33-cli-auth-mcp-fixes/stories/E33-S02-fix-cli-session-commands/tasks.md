# Story E33-S02 - Tasks

## Overview

4 tasks to fix CLI session commands and relative time formatting.

## T1: Fix Session Status Double-Unwrap

**Description**: In `apps/cli/src/commands/session.ts:268-276`, remove the extra `.data` access since `ApiClient.request()` already unwraps the response wrapper. Access lock properties directly from `lockInfo`.

**Acceptance**:

- [x] Session status command retrieves lock info without error
- [x] Lock information is displayed correctly (lock holder, expiry time, etc.)
- [x] No undefined property access errors
- [x] Response structure matches API contract in `apps/api/src/routes/thread.ts`
- [x] Tests verify correct response unwrapping

**Implementation Notes**:

- Review `ApiClient.request()` implementation to understand unwrapping behavior
- Check actual API response structure from thread routes
- Verify lock properties available on unwrapped response
- Add debug logging to show response structure if needed
- Update TypeScript types to match unwrapped response structure

---

## T2: Fix Session Push Body

**Description**: In `apps/cli/src/commands/session.ts:407-416`, verify the POST body matches what `/threads/:id/messages/sync` expects. Check API route at `apps/api/src/routes/thread.ts:486+` for expected field names and adjust CLI request accordingly.

**Acceptance**:

- [x] API endpoint `/threads/:id/messages/sync` is correctly identified and documented
- [x] CLI POST body structure matches API expectations
- [x] Session push command successfully syncs to API
- [x] Error responses are handled and displayed clearly
- [x] Tests verify correct request body structure

**Implementation Notes**:

- Locate the thread message sync endpoint in `apps/api/src/routes/thread.ts`
- Check both route handler and service layer for expected fields
- May need to transform CLI data (e.g., transcript format) to match API format
- Add validation that required fields are present before posting
- Consider adding --dry-run flag to preview what will be sent

---

## T3: Fix Relative Time for Future Dates

**Description**: In `apps/cli/src/lib/format.ts:36-48`, handle future dates (like lock expiry) by showing "in X minutes" instead of negative values. Handle invalid dates gracefully.

**Acceptance**:

- [x] Future dates display as "in X minutes/hours/days"
- [x] Past dates display as "X minutes/hours/days ago"
- [x] Invalid dates display as "unknown" or similar
- [x] Handles edge cases (same day, same week, far future)
- [x] Tests cover all time ranges and edge cases

**Implementation Notes**:

- Use consistent date library (check what's already used in codebase)
- Calculate millisecond difference between now and target date
- Determine sign (positive = future, negative = past)
- Format with absolute value and appropriate direction
- Consider rounding to nearest unit (minutes, hours, days as appropriate)
- Add unit tests for various time differences

---

## T4: Add Tests for Each Fix

**Description**: Add comprehensive unit tests for each of the three fixes in session commands and format utilities.

**Acceptance**:

- [x] Test for session status unwrapping (verify no .data.data access)
- [x] Test for session push request body (verify correct fields)
- [x] Test for relative time with future dates (verify "in X" formatting)
- [x] All tests pass with current implementation
- [x] Tests document expected behavior

**Implementation Notes**:

- Create test file at `apps/cli/src/__tests__/session.test.ts` or similar
- Mock API responses to simulate lock info structure
- Test both valid and invalid responses
- Mock time for relative time tests (use jest.useFakeTimers or similar)
- Test future dates, past dates, and edge cases
- Consider adding integration tests if possible

---

## Task Dependencies

- T1 and T3 are independent (can be worked in parallel)
- T2 depends on: Locating and understanding API endpoint (light dependency)
- T4 depends on: T1, T2, T3 complete (to test all fixes)

## Effort Estimate

- T1: 1-2 hours (response structure review and fix)
- T2: 2-3 hours (API endpoint research and request body alignment)
- T3: 1-2 hours (relative time calculation implementation)
- T4: 2-3 hours (comprehensive test writing)

**Total**: ~6-10 hours
