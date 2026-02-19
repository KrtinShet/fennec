# E45-S01 Tasks

- [x] T1. Setup OpenTelemetry SDK in apps/api (telemetry.ts with OTLP exporter, tracer, withSpan helper)
- [x] T2. Setup lightweight OTel in packages/daemon (esbuild-compatible, no auto-instrumentations)
- [x] T3. Add Grafana Tempo to docker-compose.yml (ports 4317/4318/3200)
- [x] T4. Add env var documentation to .env.example (OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME, OTEL_TRACES_SAMPLER)
- [x] T5. Write smoke test (withSpan callback execution, tracer defined, error propagation)
