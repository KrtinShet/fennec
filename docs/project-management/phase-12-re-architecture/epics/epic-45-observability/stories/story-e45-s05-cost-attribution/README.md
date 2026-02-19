# E45-S05 - Cost Attribution

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 2-3
- Status: Not Started

## Goal

Attribute token costs to workspace, project, and thread with USD estimates. Every agent turn span includes token count attributes (`input_tokens`, `output_tokens`, `cache_read_tokens`). A cost attribution service aggregates these into per-workspace cost summaries visible on the dashboard.

## Deliverables

- Token cost span attributes in `packages/daemon/src/stream.ts` — parse Claude CLI stream-json for usage
- `apps/api/src/services/cost-attribution.ts` — aggregate token counts into cost records in DB
- Cost DB schema in `packages/db/src/schema/cost.ts` (workspace, project, thread, timestamp, input/output tokens, USD estimate)
- Cost record upsert on `daemon-event` ingestion in `apps/api/src/routes/daemon-event.ts`
- Agent model pricing table in `apps/api/src/lib/pricing.ts`

## Dependencies

- E45-S02 (Execution Trace Model) — token counts come from execution spans
- E38-S01 (Thread/Execution Context Separation) — cost scoped to execution context

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
