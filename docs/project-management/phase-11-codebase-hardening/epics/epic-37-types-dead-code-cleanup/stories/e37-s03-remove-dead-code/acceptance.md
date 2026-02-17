# E37-S03 Acceptance Criteria - Remove Dead Code

## Definition of Done

This story is complete when ALL of the following criteria are met:

### ORPC Dead Code Removal (T1)

- [ ] `getORPCClient` function removed from `apps/cli/src/lib/client.ts`
- [ ] ORPC-related imports removed from client.ts
- [ ] `@orpc/client` removed from `apps/cli/package.json`
- [ ] `@fennec/cli-api-contract` removed from `apps/cli/package.json`
- [ ] No references to ORPC remain in CLI codebase
- [ ] `packages/cli-api-contract/` deleted or repurposed
- [ ] No broken imports in CLI
- [ ] `pnpm install` succeeds without errors

### Hono 501 Route Removal (T2)

- [ ] Catch-all 501 handler removed from `apps/api/src/routes/cli.ts:283-292`
- [ ] CLI routes file properly formatted
- [ ] No syntax errors in routes file
- [ ] API still serves valid routes correctly
- [ ] Tests pass for CLI routes
- [ ] No broken error handling

### Shared resolveProjectId Extraction (T3)

- [ ] `apps/cli/src/lib/resolve-project-id.ts` created with shared function
- [ ] Function properly typed and exported
- [ ] `apps/cli/src/commands/thread.ts` imports from lib
- [ ] `apps/cli/src/commands/task.ts` imports from lib
- [ ] `apps/cli/src/commands/status.ts` imports from lib
- [ ] Local function definitions removed from all three commands
- [ ] Only one resolveProjectId function exists in codebase
- [ ] Behavior identical to before extraction
- [ ] CLI tests pass

### Shared resolveRepoCredentials Extraction (T4)

- [ ] `apps/api/src/lib/resolve-repo-credentials.ts` created with shared function
- [ ] Function properly typed and exported
- [ ] `apps/api/src/services/queue.ts` imports from lib
- [ ] `apps/api/src/services/turn-processor.ts` imports from lib
- [ ] Local function definitions removed from both services
- [ ] Only one resolveRepoCredentials function exists in codebase
- [ ] Behavior identical to before extraction
- [ ] API tests pass

### Dead Web Fetcher Removal (T5)

- [ ] `apps/web/src/lib/fetcher.ts` deleted
- [ ] No broken imports from fetcher removal
- [ ] `pnpm build` succeeds for web app
- [ ] No typecheck errors
- [ ] Web tests pass (if applicable)

### Unused listSessions Removal (T6)

- [ ] `listSessions` function removed from `apps/cli/src/lib/manifest.ts:90-99`
- [ ] No references to listSessions remain in codebase
- [ ] manifest.ts still exports required functions
- [ ] CLI tests pass
- [ ] No typecheck errors

### Unused Import Fixes (T7)

- [ ] `cn` import removed from `apps/web/src/components/personas/persona-list.tsx:32`
- [ ] No other unused imports in persona-list.tsx
- [ ] All unused imports project-wide removed
- [ ] `pnpm lint` passes for web package
- [ ] Component functionality unaffected

### Full Build Verification (T8)

- [ ] `pnpm build` passes with exit code 0
- [ ] Build completes without errors or warnings
- [ ] `pnpm typecheck` passes (no new errors)
- [ ] `pnpm lint` passes (no new errors)
- [ ] `pnpm test` passes (all tests pass)
- [ ] No test failures or regressions
- [ ] No broken functionality introduced

### Code Quality

- [ ] All removals are clean and complete
- [ ] No orphaned code or broken references remain
- [ ] Each removal is logically isolated
- [ ] No duplicate utility functions remain
- [ ] Codebase is more maintainable post-cleanup
- [ ] No console errors or warnings

## Summary of Dead Code Removed

- [ ] ORPC client code (1 function, 2 dependencies)
- [ ] Hono 501 catch-all route (1 route handler)
- [ ] Duplicate resolveProjectId functions (3 instances → 1 shared)
- [ ] Duplicate resolveRepoCredentials functions (2 instances → 1 shared)
- [ ] Web fetcher utility (1 file)
- [ ] Unused listSessions function (1 function)
- [ ] Unused cn import (1 import)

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

- [ ] Developer: Story implementation complete
- [ ] Code review: All removals reviewed and verified
- [ ] QA: Verification steps executed and passed
- [ ] Owner: Story accepted as complete

## Notes

- Dead code removal may be done incrementally during the sprint
- Each removal should be a separate commit for traceability
- Verify no breaking changes after each removal
- Document any unexpected issues encountered
