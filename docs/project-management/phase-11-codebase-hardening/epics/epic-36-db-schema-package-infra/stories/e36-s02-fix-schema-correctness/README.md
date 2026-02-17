# E36-S02 - Fix Schema Correctness

## Goal

Fix DB schema issues including missing timezone awareness on timestamps, incorrect financial types, and missing constraints.

## Status

Not Started

## Timeline

Week 37 Day 2-3

## Motivation

Database schema correctness ensures:

- Timestamps correctly handle timezone conversions (critical for multi-timezone teams)
- Financial amounts maintain precision required for billing and budget tracking
- Data relationships are enforced at the database level

## Tasks

- [ ] **T1**: Standardize timestamps (add `{ withTimezone: true }` to all columns)
- [ ] **T2**: Fix financial amounts (change `real` to `numeric`)
- [ ] **T3**: Add workspace member unique constraint
- [ ] **T4**: Run `pnpm db:push` and verify schema changes

See `tasks.md` for detailed code locations and acceptance criteria.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
