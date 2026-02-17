# E31-S01 Task Breakdown

## T1. Fix thread lock release

- [ ] Add finally block to `executeTask()` in `apps/api/src/services/queue.ts:370-386` that releases thread lock (sets `locked_by = NULL`, `locked_at = NULL`)
- [ ] Ensure lock is released on both success and failure paths
- [ ] Add test verifying lock release after task completion
- [ ] Add test verifying lock release after task failure

## T2. Fix sandbox cleanup transaction

- [ ] Move `sandboxProvider.hibernateById()` call outside the `FOR UPDATE` transaction in `apps/api/src/services/sandbox-manager.ts:54-68`
- [ ] Use a separate async cleanup step that runs after the transaction commits
- [ ] Add test verifying sandbox cleanup doesn't hold transaction lock

## T3. Fix rate limiter memory leak

- [ ] Add eviction policy to `WorkspaceRateLimiter.buckets` Map in `apps/api/src/services/queue.ts:29-55`
- [ ] Implement LRU or periodic cleanup of stale buckets (e.g., evict entries not accessed in 1 hour)
- [ ] Add test verifying bucket eviction

---

Total Estimate: 4 hours (1 day)
