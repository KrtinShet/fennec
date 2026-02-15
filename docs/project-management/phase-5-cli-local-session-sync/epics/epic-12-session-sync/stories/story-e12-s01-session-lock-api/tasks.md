# E12-S01: Tasks

## T1: Create POST /api/threads/:id/lock -- acquire local lock

- [x] Add route handler in `apps/api/src/routes/thread.ts`
- [x] Validate thread exists and user has access
- [x] Check thread status is not "working" or "booting" (fail with 409 Conflict)
- [x] Check no existing lock (fail with 409 if already locked by another user)
- [x] Set `lockedBy = userId`, `lockType = "local"`, `lockedAt = now()`
- [x] Return lock details in response (lockId, lockedAt, expiresAt)

## T2: Create DELETE /api/threads/:id/lock -- release lock

- [x] Add route handler in `apps/api/src/routes/thread.ts`
- [x] Validate that the requesting user holds the lock (fail with 403 if not)
- [x] Set `lockedBy = null`, `lockType = null`, `lockedAt = null`
- [x] Return success confirmation
- [x] Allow admin override to release any lock

## T3: Implement lock validation -- fail if thread is "working" or "booting"

- [x] Create `validateLockEligibility()` in `apps/api/src/services/thread.ts`
- [x] Check thread.status against disallowed states: "working", "booting"
- [x] Return descriptive error: "Cannot lock thread while agent is {status}"
- [x] Check for existing lock by different user
- [x] Allow re-locking by the same user (idempotent)

## T4: Implement stale lock timeout -- 24h auto-expiry

- [x] Add `LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000` constant
- [x] Create `isLockStale(lockedAt: Date): boolean` helper
- [x] On lock acquisition, check if existing lock is stale and auto-expire it
- [x] Add scheduled cleanup job or check-on-access pattern for stale locks
- [ ] Log stale lock expirations for debugging

## T5: Update queue processor to check lock before dispatching

- [x] In queue processor, before dispatching a thread to daemon, check `lockedBy`
- [x] If thread is locked (lockedBy is set and not stale), skip dispatch
- [x] Log skipped dispatch with lock details
- [x] Move thread back to "queued" or leave in current state
- [x] Ensure cloud lock acquisition also uses the same locking logic
