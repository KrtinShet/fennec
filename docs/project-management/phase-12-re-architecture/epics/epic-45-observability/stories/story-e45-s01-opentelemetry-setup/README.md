# E45-S01 - OpenTelemetry Setup

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 1-2
- Status: Not Started

## Goal

Bootstrap OpenTelemetry SDK in `apps/api` and `packages/daemon`. Configure OTLP exporter to Grafana Tempo. Add Tempo to `docker-compose.yml`. Establish trace propagation conventions for use by all subsequent instrumentation stories.

## Deliverables

- `apps/api/src/lib/telemetry.ts` — OTel SDK initialization (tracer provider, exporter, propagators)
- Grafana Tempo service in `docker-compose.yml` (port 4317/4318 OTLP, port 3200 HTTP query)
- `packages/daemon/src/telemetry.ts` — lightweight OTel setup compatible with esbuild single-file bundle
- Environment variable documentation for `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`
- W3C `traceparent` / `tracestate` propagation wired as default

## Dependencies

- None — first story in E45

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
