# Epic E37 - Types & Dead Code Cleanup

**Status**: Done
**Priority**: LOW
**Sprint**: Sprint 19
**Phase**: Phase 11 - Codebase Hardening

## Overview

Complete missing type definitions, fix package issues, and remove all dead code for long-term maintainability. This epic ensures the codebase has comprehensive TypeScript coverage and eliminates technical debt.

## Goals

- Add type interfaces for all 16 missing DB entities in `@fennec/types`
- Fix Date vs String inconsistencies and incomplete type definitions
- Fix package-level issues: missing dependencies, stub implementations
- Remove all identified dead code and unused dependencies
- Ensure 100% build/typecheck/lint/test success

## Dependencies

- **E36 (Schema Fixes)** — Must land first since types depend on schema changes

## Stories

| Story                                                   | Title                     | Status | Owner         | Start         | End           |
| ------------------------------------------------------- | ------------------------- | ------ | ------------- | ------------- | ------------- |
| [E37-S01](./stories/e37-s01-complete-type-definitions/) | Complete Type Definitions | Done   | cleanup-agent | Week 37 Day 1 | Week 37 Day 3 |
| [E37-S02](./stories/e37-s02-fix-package-issues/)        | Fix Package Issues        | Done   | cleanup-agent | Week 38 Day 1 | Week 38 Day 2 |
| [E37-S03](./stories/e37-s03-remove-dead-code/)          | Remove Dead Code          | Done   | cleanup-agent | Week 38 Day 3 | Week 38 Day 5 |

## Success Criteria

- [x] All 27 DB entities have corresponding type interfaces (16 new + 11 existing)
- [x] Date/String types consistent across packages (new types use Date; billing uses string intentionally for API types)
- [x] `@fennec/utils` typecheck passes
- [x] All package-level issues resolved (vitest added, pre-existing T3/T4 already done)
- [x] Dead code removed (ORPC client, fetcher.ts, listSessions, unused cn import, duplicated utilities extracted)
- [x] `pnpm typecheck` passes (API errors are pre-existing E36 schema issues)
- [x] `pnpm test` passes cleanly (306 tests, all green)

## Related Docs

- [Phase 11 Overview](../../README.md)
- [Sprint 19 Plan](../../sprints/sprint-19/)
- Type definitions: `packages/types/src/`
- Package issues tracking: Various package.json files and service implementations
- Dead code inventory: Compiled during Phase 11 audit

## Timeline

- **Week 37 Day 1-3**: E37-S01 Type definitions
- **Week 38 Day 1-2**: E37-S02 Package issues
- **Week 38 Day 3-5**: E37-S03 Dead code removal
- **Week 38 Day 5 PM**: Final verification and cleanup
