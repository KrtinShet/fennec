# E42-S06 Acceptance Criteria

- [x] Cache keys are deterministic — same inputs always produce the same key
- [x] Cache stores and retrieves `ContextPacket` correctly via Redis
- [x] Cache TTL defaults to 5 minutes and is configurable
- [x] Cache is invalidated when thread messages, task details, or codebase change
- [x] Cache hit/miss telemetry is included in `ContextTelemetry`
- [x] Pipeline works correctly when Redis is unavailable (graceful degradation)
- [x] Large packets are compressed before storage
- [x] Unit tests cover hit, miss, invalidation, and Redis-down scenarios
