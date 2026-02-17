# E31-S01 Task Breakdown

## T1. Fix thread lock release

- [x] Add finally block to `executeTask()` in `apps/api/src/services/queue.ts` that releases thread lock (sets `locked_by = NULL`, `locked_at = NULL`)
- [x] Ensure lock is released on both success and failure paths

## T2. Fix sandbox cleanup transaction

- [x] Move `sandboxProvider.hibernateById()` call outside the `FOR UPDATE` transaction in `apps/api/src/services/sandbox-manager.ts`
- [x] Use a separate async cleanup step that runs after the transaction commits

## T3. Fix rate limiter memory leak

- [x] Add eviction policy to `WorkspaceRateLimiter.buckets` Map in `apps/api/src/services/queue.ts`
- [x] Implement periodic cleanup of stale buckets (evict entries not accessed in 1 hour)

---

Total Estimate: 4 hours (1 day)
