# E46-S02 - Query Key Normalization

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Establish a consistent query key factory for all domains (workspace, project, thread, task, sprint, message) so that cache invalidation is predictable and hierarchical. Replace ad-hoc string-based query keys with structured factory functions.

## Deliverables

- Query key factory module at `apps/web/src/api/query-keys.ts`
- All 27 hook files in `apps/web/src/api/` migrated to use factory keys
- Hierarchical invalidation support (e.g., invalidating `projects` also invalidates all project-scoped queries)

## Dependencies

- E46-S01 (State Audit) — audit identifies all existing query keys in use

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
