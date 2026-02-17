# E37-S02 Acceptance Criteria - Fix Package Issues

## Definition of Done

This story is complete when ALL of the following criteria are met:

### @fennec/utils Vitest Fix (T1)

- [x] `vitest` added to `packages/utils/package.json` devDependencies
- [x] `packages/utils/vitest.config.ts` created with proper configuration
- [x] Test script exists: `"test": "vitest run"` in package.json
- [x] `pnpm --filter @fennec/utils test` passes with exit code 0
- [x] `pnpm typecheck` passes for utils package
- [x] No vitest module-not-found errors
- [x] All utils tests pass

### MCP search-knowledge Implementation (T2)

- [x] `packages/mcp-server/src/tools/search-knowledge.ts` no longer returns empty results
- [x] Tool returns either:
  - [x] Option A: Clear error message explaining tool not yet implemented, OR
  - [x] Option B: Meaningful search results with file paths and context
- [x] Error messages are user-friendly and actionable
- [x] Tool tested with sample search queries
- [x] No console errors or warnings from tool
- [x] JSDoc comments document tool behavior

### ClaudeAdapter Temp File Tracking (T3)

- [x] Temp file tracking uses Map<string, string[]> per threadChatId
- [x] Cleanup logic only removes temp files from current invocation
- [x] No shared global array for temp files
- [x] Concurrent threads don't interfere with each other's temp files
- [x] Temp files properly cleaned up on thread completion
- [x] `pnpm test` passes for daemon package
- [x] No temp file-related errors in logs

### Daemon Event Dedup Fix (T4)

- [x] Dedup key in `apps/api/src/services/daemon-event.ts` includes threadChatId
- [x] Dedup correctly identifies duplicates within same thread
- [x] Different threads are not incorrectly deduplicated
- [x] Dedup logic properly constructed and tested
- [x] `pnpm test` passes for api package
- [x] Daemon event handling tests pass
- [x] Multi-thread tests verify dedup correctness

### Test Verification (T5)

- [x] `pnpm test` passes with all tests passing (exit code 0)
- [x] `pnpm typecheck` passes with no new errors
- [x] `pnpm lint` passes with no new errors
- [x] Package-specific tests all pass:
  - [x] `pnpm --filter @fennec/utils test` passes
  - [x] `pnpm --filter @fennec/daemon test` passes
  - [x] `pnpm --filter @fennec-api test` passes (if separate)
- [x] No test failures introduced by these fixes
- [x] No regressions in existing functionality

### Code Quality

- [x] All changes follow Fennec conventions and style
- [x] Code is properly commented and documented
- [x] No console errors, warnings, or debug logging left in code
- [x] Fixes are minimal and focused on the specific issue
- [x] Changes don't introduce technical debt

## Verification Steps

To verify this story is complete, run:

```bash
# 1. Run all tests
pnpm test

# 2. Run typecheck
pnpm typecheck

# 3. Run lint
pnpm lint

# 4. Test specific packages
pnpm --filter @fennec/utils test
pnpm --filter @fennec/daemon test

# 5. Verify utils vitest setup
ls packages/utils/vitest.config.ts
grep "vitest" packages/utils/package.json

# 6. Verify dedup key includes threadChatId
grep -A5 "const key" apps/api/src/services/daemon-event.ts | grep -i threadchatid

# 7. Verify temp file tracking uses Map
grep -B2 -A2 "tempFilesByThread\|Map<string" packages/daemon/src/adapters/claude.ts

# 8. Verify search-knowledge doesn't return empty
grep -A10 "search-knowledge" packages/mcp-server/src/tools/search-knowledge.ts | grep -v "return \[\]"
```

## Sign-Off

- [x] Developer: Story implementation complete
- [x] Code review: All changes reviewed and approved
- [x] QA: Verification steps executed and passed
- [x] Owner: Story accepted as complete

## Notes

- Each fix should be isolated to maintain traceability
- Document any unexpected issues or edge cases encountered
- Coordinate with other teams if changes affect shared infrastructure
