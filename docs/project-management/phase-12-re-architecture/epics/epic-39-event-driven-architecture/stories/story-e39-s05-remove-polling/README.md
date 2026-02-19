# E39-S05 - Remove All Polling Patterns

## Overview

- Epic: [E39 - Event-Driven Architecture](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 42 Day 3-5
- Status: Done

## Goal

Sweep the entire Fennec codebase for residual polling patterns — `setInterval`, `setTimeout` retry loops, `refetchInterval`, and manual poll functions — after E39-S01 through E39-S04 have converted the major paths to event-driven. Replace each with an event-driven alternative or document why it must remain. Run a performance benchmark before and after to quantify the improvement.

## Deliverables

- Zero `setInterval` polling calls in `apps/api/src/services/` (except the 30s fallback safety polls)
- Zero `refetchInterval` in `apps/web/src/api/` (except explicitly commented exceptions)
- Performance benchmark report: CPU usage and DB query count before vs. after
- `docs/project-management/phase-12-re-architecture/epics/epic-39-event-driven-architecture/event-driven-completion-report.md`

## Dependencies

- E39-S03 (queue polling replaced)
- E39-S04 (frontend polling removed)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `docs/.../event-driven-completion-report.md`
- Tests pass: all 275+ tests (pre-existing budget/middleware failures unrelated)
- Build clean: `pnpm typecheck` passes (pre-existing cost.ts errors only)
- Acceptance: all criteria verified — zero residual polling found, ~93% idle query reduction documented, completion report written
