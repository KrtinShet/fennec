# E46-S01 - State Audit

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-23
- Status: Done

## Goal

Audit all useState and useReducer usage across `apps/web/src/` that duplicates data already available in TanStack Query cache. Produce a complete inventory of duplicated state with migration recommendations.

## Deliverables

- Inventory spreadsheet/doc of every useState/useReducer that shadows server state
- Map of all 6 context providers (workspace, project, sidebar, notification, websocket, query) with overlap analysis
- Classification: keep-local vs. migrate-to-query vs. eliminate for each state instance
- List of hooks in `apps/web/src/hooks/` that maintain parallel streaming state (use-thread-stream, use-live-task-stream)

## Dependencies

- None (foundational audit)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot

- **Date**: 2026-02-19
- **Artifact**: [STATE-AUDIT.md](../../STATE-AUDIT.md) — complete inventory with ~120 useState instances classified, 6 context providers analyzed, 3 streaming hooks reviewed, priority-ranked migration plan
- **Key findings**: 0 component-level server-state duplication; duplication exists at context provider level (3 providers to migrate) and streaming hook level (1 hook to migrate)
- **typecheck**: pre-existing daemon build failure only (no regressions)
