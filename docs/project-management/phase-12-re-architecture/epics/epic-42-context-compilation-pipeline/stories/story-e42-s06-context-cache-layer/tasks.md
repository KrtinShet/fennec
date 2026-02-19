# E42-S06 Task Breakdown

## T1. Implement cache key generation

- [ ] Create `apps/api/src/services/context-pipeline/context-cache.ts`
- [ ] Generate deterministic hash from: thread message count + latest message ID, task ID + updated_at, codebase commit SHA
- [ ] Use a fast hash algorithm (e.g., xxhash or SHA-256 truncated) for key generation
- [ ] Include pipeline config version in key to invalidate on config changes

## T2. Implement Redis cache store

- [ ] Store serialized `ContextPacket` in Redis with configurable TTL (default: 5 minutes)
- [ ] Use Redis connection from existing `packages/realtime` or shared Redis client
- [ ] Implement `get(key)`, `set(key, packet, ttl)`, `invalidate(key)` methods
- [ ] Handle large packets: compress with gzip before storing if over threshold

## T3. Implement cache invalidation

- [ ] Invalidate on new thread messages (thread message count changes)
- [ ] Invalidate on task status/description updates
- [ ] Invalidate on codebase changes (new commit in sandbox)
- [ ] Provide a manual invalidation API for admin/debug use

## T4. Add telemetry and graceful degradation

- [ ] Track cache hit/miss ratio in `ContextTelemetry`
- [ ] Log cache latency (time saved on hits vs. compilation time on misses)
- [ ] When Redis is unavailable, fall through to fresh compilation without errors
- [ ] Write unit tests with mock Redis client

---

Total Estimate: 6 hours
