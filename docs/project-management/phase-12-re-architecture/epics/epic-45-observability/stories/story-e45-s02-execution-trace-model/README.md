# E45-S02 - Execution Trace Model

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 2-3
- Status: Not Started

## Goal

Instrument the core execution pipeline — from user message submission through to agent response — with OTel spans. Every execution produces a root trace with child spans at each stage. Span attributes capture structured metadata (thread ID, workspace ID, sandbox provider, token counts).

## Deliverables

- Spans in `apps/api/src/services/turn-processor.ts`: `turn.create`, `turn.compile_context`, `turn.dispatch_agent`
- Spans in `apps/api/src/services/queue.ts`: `queue.enqueue`, `queue.dequeue`, `queue.process`
- Spans in `apps/api/src/services/sandbox-manager.ts`: `sandbox.provision`, `sandbox.setup`, `sandbox.teardown`
- Spans in `packages/daemon/src/`: `daemon.spawn`, `daemon.stream`, `daemon.deliver`
- Shared span attribute constants in `packages/types/src/telemetry.types.ts`

## Dependencies

- E45-S01 (OTel Setup) — tracer must be initialized before spans can be created

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
