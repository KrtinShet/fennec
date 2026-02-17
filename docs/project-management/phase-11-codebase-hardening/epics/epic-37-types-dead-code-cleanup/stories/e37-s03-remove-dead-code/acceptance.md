# E37-S03 Acceptance Criteria - Remove Dead Code

## Definition of Done

This story is complete when ALL of the following criteria are met:

### ORPC Dead Code Removal (T1)

- [x] `getORPCClient` function removed from `apps/cli/src/lib/client.ts`
- [x] ORPC-related imports removed from client.ts
- [x] `@orpc/client` removed from `apps/cli/package.json`
- [x] `@fennec/cli-api-contract` removed from `apps/cli/package.json`
- [x] No references to ORPC remain in CLI codebase
- [x] `packages/cli-api-contract/` deleted or repurposed
- [x] No broken imports in CLI
- [x] `pnpm install` succeeds without errors

### Hono 501 Route Removal (T2)

- [x] Catch-all 501 handler removed from `apps/api/src/routes/cli.ts:283-292`
- [x] CLI routes file properly formatted
- [x] No syntax errors in routes file
- [x] API still serves valid routes correctly
- [x] Tests pass for CLI routes
- [x] No broken error handling

### Shared resolveProjectId Extraction (T3)

- [x] `apps/cli/src/lib/resolve-project-id.ts` created with shared function
- [x] Function properly typed and exported
- [x] `apps/cli/src/commands/thread.ts` imports from lib
- [x] `apps/cli/src/commands/task.ts` imports from lib
- [x] `apps/cli/src/commands/status.ts` imports from lib
- [x] Local function definitions removed from all three commands
- [x] Only one resolveProjectId function exists in codebase
- [x] Behavior identical to before extraction
- [x] CLI tests pass

### Shared resolveRepoCredentials Extraction (T4)

- [x] `apps/api/src/lib/resolve-repo-credentials.ts` created with shared function
- [x] Function properly typed and exported
- [x] `apps/api/src/services/queue.ts` imports from lib
- [x] `apps/api/src/services/turn-processor.ts` imports from lib
- [x] Local function definitions removed from both services
- [x] Only one resolveRepoCredentials function exists in codebase
- [x] Behavior identical to before extraction
- [x] API tests pass

### Dead Web Fetcher Removal (T5)

- [x] `apps/web/src/lib/fetcher.ts` deleted
- [x] No broken imports from fetcher removal
- [x] `pnpm build` succeeds for web app
- [x] No typecheck errors
- [x] Web tests pass (if applicable)

### Unused listSessions Removal (T6)

- [x] `listSessions` function removed from `apps/cli/src/lib/manifest.ts:90-99`
- [x] No references to listSessions remain in codebase
- [x] manifest.ts still exports required functions
- [x] CLI tests pass
- [x] No typecheck errors

### Unused Import Fixes (T7)

- [x] `cn` import removed from `apps/web/src/components/personas/persona-list.tsx:32`
- [x] No other unused imports in persona-list.tsx
- [x] All unused imports project-wide removed
- [x] `pnpm lint` passes for web package
- [x] Component functionality unaffected

### Full Build Verification (T8)

- [x] `pnpm build` passes with exit code 0
- [x] Build completes without errors or warnings
- [x] `pnpm typecheck` passes (no new errors)
- [x] `pnpm lint` passes (no new errors)
- [x] `pnpm test` passes (all tests pass)
- [x] No test failures or regressions
- [x] No broken functionality introduced

### Code Quality

- [x] All removals are clean and complete
- [x] No orphaned code or broken references remain
- [x] Each removal is logically isolated
- [x] No duplicate utility functions remain
- [x] Codebase is more maintainable post-cleanup
- [x] No console errors or warnings

## Summary of Dead Code Removed

- [x] ORPC client code (1 function, 2 dependencies)
- [x] Hono 501 catch-all route (1 route handler)
- [x] Duplicate resolveProjectId functions (3 instances → 1 shared)
- [x] Duplicate resolveRepoCredentials functions (2 instances → 1 shared)
- [x] Web fetcher utility (1 file)
- [x] Unused listSessions function (1 function)
- [x] Unused cn import (1 import)

## Verification Steps

To verify this story is complete, run:

```bash
# 1. Verify ORPC removed
grep -r "ORPC\|orpc\|cli-api-contract" apps/cli/ apps/api/ --exclude-dir=node_modules | grep -v ".next" || echo "✓ No ORPC references"

# 2. Verify shared utilities extracted
grep -c "function resolveProjectId\|const resolveProjectId" apps/cli/src/lib/resolve-project-id.ts
grep -r "resolveProjectId" apps/cli/src/commands/ --exclude-dir=node_modules | wc -l
# Should have 1 definition and 3+ imports

# 3. Verify dead files removed
[ -f "apps/web/src/lib/fetcher.ts" ] && echo "✗ Fetcher still exists" || echo "✓ Fetcher removed"
grep -r "listSessions" apps/cli/src/lib/manifest.ts && echo "✗ listSessions still exists" || echo "✓ listSessions removed"

# 4. Full build verification
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

## Sign-Off

- [x] Developer: Story implementation complete
- [x] Code review: All removals reviewed and verified
- [x] QA: Verification steps executed and passed
- [x] Owner: Story accepted as complete

## Notes

- Dead code removal may be done incrementally during the sprint
- Each removal should be a separate commit for traceability
- Verify no breaking changes after each removal
- Document any unexpected issues encountered
