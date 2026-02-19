# E39-S03 - Replace Queue Polling with Event-Driven Dispatch

## Overview

- Epic: [E39 - Event-Driven Architecture](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 4-5
- Status: Not Started

## Goal

Remove the `setInterval` polling loop from both `TurnProcessor` and the queue `QueueProcessor` in `apps/api/src/services/`. Replace with event subscriptions: `TurnProcessor` triggers `processTurn()` on `turn_created` events; `QueueProcessor` triggers `executeTask()` on `task_queued` events. Keep a low-frequency fallback poll (30s) as a safety net for missed events during reconnect windows.

## Deliverables

- Updated `apps/api/src/services/turn-processor.ts` — event-driven, fallback 30s poll
- Updated `apps/api/src/services/queue.ts` — event-driven, fallback 30s poll
- Updated `apps/api/src/services/sandbox-manager.ts` — reacts to `execution_complete` events to update status
- Integration test: end-to-end turn dispatch → event → processing, timing < 200ms

## Dependencies

- E39-S02 must be complete (`eventBus` singleton available)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
