# Story E37-S03 - Remove Dead Code

**Status**: Not Started
**Epic**: E37 - Types & Dead Code Cleanup
**Sprint**: Sprint 19
**Week**: 38
**Days**: Day 3-5

## Goal

Remove all identified dead code, unused dependencies, and duplicate utility functions. Clean up the codebase to reduce maintenance burden and improve clarity.

## Background

During the Phase 11 codebase audit, the following dead code was identified:

1. **ORPC dead code** — `@fennec/cli-api-contract` package and ORPC client in CLI are unused
2. **CLI Hono 501 route** — Catch-all 501 handler serves no purpose
3. **Duplicated utilities** — resolveProjectId and resolveRepoCredentials duplicated across files
4. **Dead web fetcher** — `apps/web/src/lib/fetcher.ts` unused
5. **Unused manifest functions** — listSessions in CLI manifest not called
6. **Unused imports** — cn import in persona-list component not used

This story removes all dead code, reducing codebase complexity and maintenance burden while improving developer clarity.

## Tasks

See [tasks.md](./tasks.md) for detailed task breakdown.

**Summary:**

1. Remove ORPC dead code and dependencies
2. Remove CLI Hono 501 catch-all route
3. Extract and centralize duplicate resolveProjectId utility
4. Extract and centralize duplicate resolveRepoCredentials utility
5. Remove dead web fetcher
6. Remove unused listSessions function
7. Fix unused imports
8. Run full build/typecheck/lint/test verification

## Acceptance Criteria

See [acceptance.md](./acceptance.md)

## Related Files

- `apps/cli/src/lib/client.ts` — ORPC client
- `apps/api/src/routes/cli.ts:283-292` — Hono 501 route
- `apps/cli/src/commands/{thread,task,status}.ts` — duplicated resolveProjectId
- `apps/api/src/services/{queue,turn-processor}.ts` — duplicated resolveRepoCredentials
- `apps/web/src/lib/fetcher.ts` — dead fetcher
- `apps/cli/src/lib/manifest.ts:90-99` — unused listSessions
- `apps/web/src/components/personas/persona-list.tsx:32` — unused cn import

## Owner

TBD

## Notes

- Each removal should be tested independently
- Ensure no breaking changes to existing functionality
- Update imports if removing shared utilities
- Verify full build succeeds after each major removal
