# E39-S01 - Design Event Bus Architecture

## Overview

- Epic: [E39 - Event-Driven Architecture](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 1-2
- Status: Not Started

## Goal

Produce the full architecture specification for Fennec's event bus: a two-layer system combining PostgreSQL `LISTEN/NOTIFY` for cross-process events (API process ↔ daemon process) and Node.js `EventEmitter` for in-process dispatch (turn processor, queue processor, WebSocket broadcaster). Define the typed event catalog, channel naming convention, failure handling strategy, and connection lifecycle.

## Deliverables

- `docs/system-design/event-bus-architecture.md` — full architecture document with diagrams
- `packages/realtime/src/events.types.ts` — TypeScript event catalog (all event shapes)
- `packages/realtime/src/channels.ts` — channel name constants
- Design decision record for: pg-listen vs. pg-boss vs. raw pg LISTEN/NOTIFY

## Dependencies

- None — first story in E39

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
