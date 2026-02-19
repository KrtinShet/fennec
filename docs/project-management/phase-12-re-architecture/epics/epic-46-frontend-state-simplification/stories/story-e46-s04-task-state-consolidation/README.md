# E46-S04 - Task State Consolidation

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Remove duplicated task list state across components. Establish single `useProjectTasks` and `useSprintTasks` hooks as the sole data sources for task lists, eliminating local useState that shadows query data.

## Deliverables

- Refactored `useGetTasks` with proper query key hierarchy (project > sprint > status filters)
- New `useSprintTasks(sprintId)` hook for sprint-scoped task views
- All task list components consume data exclusively from query hooks
- `use-live-task-stream.ts` refactored to update query cache instead of maintaining parallel state

## Dependencies

- E46-S02 (Query Key Normalization) — needs consistent query keys for task domain

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
