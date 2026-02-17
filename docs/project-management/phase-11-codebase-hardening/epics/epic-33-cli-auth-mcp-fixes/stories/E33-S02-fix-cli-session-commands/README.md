# Story E33-S02 - Fix CLI Session Commands

**Status**: Not Started
**Priority**: HIGH
**Sprint**: Sprint 17
**Week**: 34
**Days**: 3-5

## Goal

Fix CLI session commands that have response parsing and request body issues.

## Context

The CLI session commands have three critical bugs:

1. **Session status double-unwrap** (`apps/cli/src/commands/session.ts:268-276`): The code accesses `.data.data` instead of just `.data`, causing double-unwrapping of the API response
2. **Session push request body** (`apps/cli/src/commands/session.ts:407-416`): The POST body doesn't match what `/threads/:id/messages/sync` expects at the API
3. **Future dates in relative time** (`apps/cli/src/lib/format.ts:36-48`): The function displays negative values for future dates (like lock expiry) instead of "in X minutes"

These bugs prevent:

- Viewing session lock information correctly
- Syncing transcript changes to the API
- Displaying lock expiry times in a user-friendly format

## Success Criteria

- [ ] `fennec session status` displays lock information correctly
- [ ] `fennec session push` successfully syncs transcript to API
- [ ] Future dates display as "in X minutes" instead of negative values
- [ ] All fixes pass new unit tests
- [ ] No regressions in other CLI commands

## Technical Details

### Fix 1: Session Status Double-Unwrap

**File**: `apps/cli/src/commands/session.ts:268-276`

Currently:

```typescript
const lockInfo = response.data.data; // Double unwrap!
```

The issue:

- `ApiClient.request()` already unwraps the outer response wrapper
- The code then unwraps again with `.data`
- This results in trying to access properties on undefined

Should be:

```typescript
const lockInfo = response.data; // ApiClient already unwrapped outer layer
// Access lock properties directly: lockInfo.lockExpiry, lockInfo.holderId, etc.
```

**Notes**:

- Check `apps/cli/src/lib/api-client.ts` to understand how responses are unwrapped
- Verify API response structure from `apps/api/src/routes/thread.ts` for session endpoint
- Access properties directly from unwrapped response

### Fix 2: Session Push Request Body

**File**: `apps/cli/src/commands/session.ts:407-416`

Currently posts something like:

```typescript
{
  transcript: [...],
  // other fields?
}
```

But the API route expects (check `apps/api/src/routes/thread.ts:486+`):

```typescript
{
  // Likely needs: messages, content, or message-specific fields
  // Check API contract for /threads/:id/messages/sync
}
```

**Notes**:

- Review API route handler for `/threads/:id/messages/sync` or equivalent
- Check service handler to understand expected request structure
- May need to transform CLI data format to match API expectations
- Add error handling to display API error messages

### Fix 3: Future Dates in Relative Time

**File**: `apps/cli/src/lib/format.ts:36-48`

Currently returns:

```typescript
relativeTime(lockExpiry); // Returns "-2 hours" for future dates
```

Should return:

```typescript
// For future dates: "in 2 hours"
// For past dates: "2 hours ago"
// For invalid dates: "unknown"
```

**Notes**:

- Use date library (dayjs, date-fns, or luxon) to calculate time difference
- Check if difference is positive (future) or negative (past)
- Format accordingly: "in X" vs "X ago"
- Handle edge cases: same day, same week, far future, invalid dates

## Tasks

See [tasks.md](./tasks.md)

## Acceptance Criteria

See [acceptance.md](./acceptance.md)

## Implementation Notes

- Coordinate with API team on session sync endpoint contract
- Add comprehensive error handling for edge cases
- Update CLI documentation with session commands
- Consider adding debug logging to help troubleshoot sync issues
- Ensure relative time formatting is used consistently across CLI output
