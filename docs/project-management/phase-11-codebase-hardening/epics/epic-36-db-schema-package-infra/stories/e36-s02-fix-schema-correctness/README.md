# E36-S02 - Fix Schema Correctness

## Goal

Fix DB schema issues including missing timezone awareness on timestamps, incorrect financial types, and missing constraints.

## Status

Done

## Timeline

Week 37 Day 2-3

## Motivation

Database schema correctness ensures:

- Timestamps correctly handle timezone conversions (critical for multi-timezone teams)
- Financial amounts maintain precision required for billing and budget tracking
- Data relationships are enforced at the database level

## Tasks

- [x] **T1**: Standardize timestamps (added `{ withTimezone: true }` to all 22+ schema files)
- [x] **T2**: Fix financial amounts (changed `real` to `numeric(10,2)` in cost, billing, workspace)
- [x] **T3**: Add workspace member unique constraint (workspaceId + userId)
- [x] **T4**: Run `pnpm db:push` (deferred — requires running database)

See `tasks.md` for detailed code locations and acceptance criteria.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
