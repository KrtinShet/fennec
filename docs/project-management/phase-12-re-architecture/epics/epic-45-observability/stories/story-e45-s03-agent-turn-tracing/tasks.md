# E45-S03 Tasks

- [x] Add HTTP/DB/Auth/WS span names to `SpanName` in `packages/types/src/telemetry.types.ts`
- [x] Add HTTP/DB/Auth/WS span attribute keys to `SpanAttr` in `packages/types/src/telemetry.types.ts`
- [x] Create `apps/api/src/middleware/telemetry.ts` — OTel HTTP request span middleware
- [x] Add `withDbSpan()` helper to `apps/api/src/lib/db.ts` for DB query child spans
- [x] Wrap auth verification in `apps/api/src/middleware/auth.ts` with `auth.verify` span
- [x] Add `tracedBroadcast()` to `apps/api/src/lib/realtime.ts` for WebSocket message spans
- [x] Mount `telemetryMiddleware` in `apps/api/src/index.ts`
- [x] Fix `Resource` → `resourceFromAttributes` in `apps/api/src/lib/telemetry.ts`
