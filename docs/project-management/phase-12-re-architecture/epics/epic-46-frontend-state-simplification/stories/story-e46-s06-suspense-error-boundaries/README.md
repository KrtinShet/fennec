# E46-S06 - Suspense & Error Boundaries

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-24
- Status: Planned

## Goal

Wrap all data-fetching page components with React Suspense for loading states and ErrorBoundary for error states. Eliminate per-component `if (loading)` / `if (error)` checks in favor of declarative boundary components.

## Deliverables

- Reusable `<DataBoundary>` component combining Suspense + ErrorBoundary
- All dashboard, thread, task, and project pages wrapped with boundaries
- Consistent loading skeleton components per page type
- Global error fallback UI with retry capability

## Dependencies

- E46-S02 (Query Key Normalization) — queries must use `suspense: true` option consistently
- E46-S03, E46-S04 (State Consolidation) — components must be cache-only before Suspense works correctly

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
