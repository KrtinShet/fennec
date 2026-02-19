# E45-S01 Acceptance Criteria

- [x] `apps/api/src/lib/telemetry.ts` exists with OTel SDK initialization, tracer provider, OTLP exporter, W3C propagator
- [x] `packages/daemon/src/telemetry.ts` exists with lightweight OTel setup compatible with esbuild single-file bundle
- [x] Grafana Tempo service added to `docker-compose.yml` with OTLP ports (4317/4318) and HTTP query port (3200)
- [x] Environment variables documented in `.env.example` (OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME, OTEL_TRACES_SAMPLER)
- [x] `initTelemetry()` called at API server startup before other imports
- [x] `withSpan(name, fn)` helper exported and tested
- [x] Smoke tests pass (4/4)
- [x] Typecheck passes (no new errors introduced)
