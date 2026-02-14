# E12-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Locks acquire and release correctly

- [ ] POST /api/threads/:id/lock sets lockedBy, lockType, lockedAt on the thread
- [ ] DELETE /api/threads/:id/lock clears all lock fields
- [ ] Only the lock holder can release their own lock
- [ ] Re-locking by the same user is idempotent (does not error)

### AC2: Lock acquisition fails when thread is in active states

- [ ] Attempting to lock a thread with status "working" returns 409 Conflict
- [ ] Attempting to lock a thread with status "booting" returns 409 Conflict
- [ ] Attempting to lock a thread already locked by another user returns 409 Conflict
- [ ] Error responses include descriptive messages

### AC3: Stale locks auto-expire after 24 hours

- [ ] A lock older than 24 hours is treated as expired
- [ ] New lock acquisition succeeds even if a stale lock exists
- [ ] Stale lock expiration is logged

### AC4: Cloud execution is blocked while thread is locked

- [ ] Queue processor skips locked threads when dispatching
- [ ] Locked threads do not have agents spawned against them
- [ ] After lock release, queue processor can dispatch to the thread normally
