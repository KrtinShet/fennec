# E36-S01 - Fix Type-Schema Mismatches

## Goal

Align all TypeScript type interfaces with their corresponding DB schema definitions to prevent runtime type mismatches.

## Status

Done

## Timeline

Week 37 Day 1-2

## Motivation

Type-schema mismatches cause runtime errors when code depends on type properties that don't exist in the database schema or vice versa. This story ensures complete alignment.

## Tasks

- [x] **T1**: Fix ThreadStatus enum (removed "deleted" from types — not in DB enum)
- [x] **T2**: Fix Sprint type (added `workspaceId`, `goal`, `description`)
- [x] **T3**: Fix Workspace type (added budget and description fields)
- [x] **T4**: Fix Project type (added status field)
- [x] **T5**: Fix Repository type (aligned `defaultBranch` nullability to `string | null`)
- [x] **T6**: Fix Message type (added metadata, source, agentSessionId)
- [x] **T7**: Ran `pnpm typecheck` — all pass (except pre-existing @fennec/utils issue)

See `tasks.md` for detailed acceptance criteria and code locations.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
