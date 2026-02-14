# E12-S01: Tasks

## T1: Create POST /api/threads/:id/lock -- acquire local lock

- [ ] Add route handler in `apps/api/src/routes/thread.ts`
- [ ] Validate thread exists and user has access
- [ ] Check thread status is not "working" or "booting" (fail with 409 Conflict)
- [ ] Check no existing lock (fail with 409 if already locked by another user)
- [ ] Set `lockedBy = userId`, `lockType = "local"`, `lockedAt = now()`
- [ ] Return lock details in response (lockId, lockedAt, expiresAt)

## T2: Create DELETE /api/threads/:id/lock -- release lock

- [ ] Add route handler in `apps/api/src/routes/thread.ts`
- [ ] Validate that the requesting user holds the lock (fail with 403 if not)
- [ ] Set `lockedBy = null`, `lockType = null`, `lockedAt = null`
- [ ] Return success confirmation
- [ ] Allow admin override to release any lock

## T3: Implement lock validation -- fail if thread is "working" or "booting"

- [ ] Create `validateLockEligibility()` in `apps/api/src/services/thread.ts`
- [ ] Check thread.status against disallowed states: "working", "booting"
- [ ] Return descriptive error: "Cannot lock thread while agent is {status}"
- [ ] Check for existing lock by different user
- [ ] Allow re-locking by the same user (idempotent)

## T4: Implement stale lock timeout -- 24h auto-expiry

- [ ] Add `LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000` constant
- [ ] Create `isLockStale(lockedAt: Date): boolean` helper
- [ ] On lock acquisition, check if existing lock is stale and auto-expire it
- [ ] Add scheduled cleanup job or check-on-access pattern for stale locks
- [ ] Log stale lock expirations for debugging

## T5: Update queue processor to check lock before dispatching

- [ ] In queue processor, before dispatching a thread to daemon, check `lockedBy`
- [ ] If thread is locked (lockedBy is set and not stale), skip dispatch
- [ ] Log skipped dispatch with lock details
- [ ] Move thread back to "queued" or leave in current state
- [ ] Ensure cloud lock acquisition also uses the same locking logic
