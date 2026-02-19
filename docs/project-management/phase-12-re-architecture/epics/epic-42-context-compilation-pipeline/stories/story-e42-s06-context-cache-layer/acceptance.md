# E42-S06 Acceptance Criteria

- [ ] Cache keys are deterministic — same inputs always produce the same key
- [ ] Cache stores and retrieves `ContextPacket` correctly via Redis
- [ ] Cache TTL defaults to 5 minutes and is configurable
- [ ] Cache is invalidated when thread messages, task details, or codebase change
- [ ] Cache hit/miss telemetry is included in `ContextTelemetry`
- [ ] Pipeline works correctly when Redis is unavailable (graceful degradation)
- [ ] Large packets are compressed before storage
- [ ] Unit tests cover hit, miss, invalidation, and Redis-down scenarios
