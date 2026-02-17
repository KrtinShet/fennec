# Story E37-S01 - Complete Type Definitions

**Status**: Not Started
**Epic**: E37 - Types & Dead Code Cleanup
**Sprint**: Sprint 19
**Week**: 37
**Days**: Day 1-3

## Goal

Add type interfaces for all 16 DB entities that currently have no types in `@fennec/types`. Fix Date vs String inconsistencies, complete the Message type, introduce a global AgentModel type union, and standardize nullable vs optional patterns across the codebase.

## Background

The codebase currently has incomplete type coverage for database entities. Many tables lack corresponding TypeScript interfaces, leading to:

- Type safety gaps when working with DB results
- Inconsistent Date/String handling
- Incomplete entity types (e.g., Message missing metadata, source, token_count)
- No standardized model type across agent-related entities
- Mixed nullable vs optional conventions

This story completes the type system, ensuring every DB entity has a corresponding TypeScript interface with consistent patterns.

## Tasks

See [tasks.md](./tasks.md) for detailed task breakdown.

**Summary:**

1. Create type files for 16 missing entities
2. Fix Date vs String inconsistency in billing.ts
3. Fix incomplete Message type
4. Create and export AgentModel type union
5. Standardize nullable vs optional patterns
6. Export all new types from index.ts
7. Run typecheck verification

## Acceptance Criteria

See [acceptance.md](./acceptance.md)

## Related Files

- `packages/types/src/` — Type definitions directory
- `packages/db/src/schema/` — Drizzle schema (reference for entity names and fields)
- `packages/types/src/index.ts` — Type package exports

## Owner

TBD

## Notes

- Coordinate with E36 for schema changes (types depend on finalized schema)
- Use `@fennec/types` package naming and export patterns
- All date fields in DB should map to TypeScript `Date` type, not `string`
- AgentModel should be used in: thread.ts, task.ts, brain.ts, and related entities
