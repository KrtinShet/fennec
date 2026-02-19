# E45-S03 Acceptance Criteria

- [x] Every inbound HTTP request creates an OTel span with method, route, status code, and duration
- [x] DB queries can produce child spans with table name and operation type via `withDbSpan()`
- [x] Auth verification produces its own span with auth method and token type attributes
- [x] WebSocket broadcasts can be traced via `tracedBroadcast()` with event type and channel
- [x] Span names and attributes are defined as constants in `@fennec/types` telemetry types
- [x] Typecheck passes (ignoring pre-existing issues)
- [x] All tests pass (ignoring pre-existing web middleware test failures)
