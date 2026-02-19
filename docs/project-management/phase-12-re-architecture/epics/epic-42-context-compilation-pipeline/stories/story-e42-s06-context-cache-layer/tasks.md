# E42-S06 Task Breakdown

## T1. Implement cache key generation

- [x] Create `apps/api/src/services/context-pipeline/context-cache.ts`
- [x] Generate deterministic hash from: thread message count + latest message ID, task ID + updated_at, codebase commit SHA
- [x] Use a fast hash algorithm (e.g., xxhash or SHA-256 truncated) for key generation
- [x] Include pipeline config version in key to invalidate on config changes

## T2. Implement Redis cache store

- [x] Store serialized `ContextPacket` in Redis with configurable TTL (default: 5 minutes)
- [x] Use Redis connection from existing `packages/realtime` or shared Redis client
- [x] Implement `get(key)`, `set(key, packet, ttl)`, `invalidate(key)` methods
- [x] Handle large packets: compress with gzip before storing if over threshold

## T3. Implement cache invalidation

- [x] Invalidate on new thread messages (thread message count changes)
- [x] Invalidate on task status/description updates
- [x] Invalidate on codebase changes (new commit in sandbox)
- [x] Provide a manual invalidation API for admin/debug use

## T4. Add telemetry and graceful degradation

- [x] Track cache hit/miss ratio in `ContextTelemetry`
- [x] Log cache latency (time saved on hits vs. compilation time on misses)
- [x] When Redis is unavailable, fall through to fresh compilation without errors
- [x] Write unit tests with mock Redis client

---

Total Estimate: 6 hours
