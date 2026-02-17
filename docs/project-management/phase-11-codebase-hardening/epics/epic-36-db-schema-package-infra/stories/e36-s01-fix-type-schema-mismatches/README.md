# E36-S01 - Fix Type-Schema Mismatches

## Goal

Align all TypeScript type interfaces with their corresponding DB schema definitions to prevent runtime type mismatches.

## Status

Not Started

## Timeline

Week 37 Day 1-2

## Motivation

Type-schema mismatches cause runtime errors when code depends on type properties that don't exist in the database schema or vice versa. This story ensures complete alignment.

## Tasks

- [ ] **T1**: Fix ThreadStatus enum (either add "deleted" to DB enum or remove from types)
- [ ] **T2**: Fix Sprint type (add `workspaceId: string`)
- [ ] **T3**: Fix Workspace type (add budget and description fields)
- [ ] **T4**: Fix Project type (add status field)
- [ ] **T5**: Fix Repository type (align `defaultBranch` nullability)
- [ ] **T6**: Fix Message type (add metadata, source, agentSessionId)
- [ ] **T7**: Run `pnpm typecheck` to verify no regressions

See `tasks.md` for detailed acceptance criteria and code locations.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
