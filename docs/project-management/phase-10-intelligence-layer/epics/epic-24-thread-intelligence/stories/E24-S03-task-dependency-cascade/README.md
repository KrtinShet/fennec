# E24-S03: Task Dependency Cascade

## Overview

- Epic: [E24 - Context Compiler & Intelligence Loop](../../README.md)
- Sprint: SPR-13
- Planned window: Week 3 Day 1-3
- Status: Not Started

## Goal

When a task completes, automatically check for dependent tasks that are now unblocked and mark them as dispatchable so the queue processor picks them up without manual intervention.

## Deliverables

- `apps/api/src/services/task-cascade.ts` — dependency-aware cascade logic
- Daemon event handler triggers cascade after terminal task events
- Queue processor respects dependencies (only claims tasks whose dependencies are all completed)
- Optional AI-driven review is skill-configurable (not a hardcoded pipeline step)

## Dependencies

- Phase 6-9 foundation (task schema with `dependsOn` column, queue processor, daemon event handler)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
