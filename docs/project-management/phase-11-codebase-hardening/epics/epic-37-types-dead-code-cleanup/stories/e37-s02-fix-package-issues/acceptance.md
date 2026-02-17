# E37-S02 Acceptance Criteria - Fix Package Issues

## Definition of Done

This story is complete when ALL of the following criteria are met:

### @fennec/utils Vitest Fix (T1)

- [ ] `vitest` added to `packages/utils/package.json` devDependencies
- [ ] `packages/utils/vitest.config.ts` created with proper configuration
- [ ] Test script exists: `"test": "vitest run"` in package.json
- [ ] `pnpm --filter @fennec/utils test` passes with exit code 0
- [ ] `pnpm typecheck` passes for utils package
- [ ] No vitest module-not-found errors
- [ ] All utils tests pass

### MCP search-knowledge Implementation (T2)

- [ ] `packages/mcp-server/src/tools/search-knowledge.ts` no longer returns empty results
- [ ] Tool returns either:
  - [ ] Option A: Clear error message explaining tool not yet implemented, OR
  - [ ] Option B: Meaningful search results with file paths and context
- [ ] Error messages are user-friendly and actionable
- [ ] Tool tested with sample search queries
- [ ] No console errors or warnings from tool
- [ ] JSDoc comments document tool behavior

### ClaudeAdapter Temp File Tracking (T3)

- [ ] Temp file tracking uses Map<string, string[]> per threadChatId
- [ ] Cleanup logic only removes temp files from current invocation
- [ ] No shared global array for temp files
- [ ] Concurrent threads don't interfere with each other's temp files
- [ ] Temp files properly cleaned up on thread completion
- [ ] `pnpm test` passes for daemon package
- [ ] No temp file-related errors in logs

### Daemon Event Dedup Fix (T4)

- [ ] Dedup key in `apps/api/src/services/daemon-event.ts` includes threadChatId
- [ ] Dedup correctly identifies duplicates within same thread
- [ ] Different threads are not incorrectly deduplicated
- [ ] Dedup logic properly constructed and tested
- [ ] `pnpm test` passes for api package
- [ ] Daemon event handling tests pass
- [ ] Multi-thread tests verify dedup correctness

### Test Verification (T5)

- [ ] `pnpm test` passes with all tests passing (exit code 0)
- [ ] `pnpm typecheck` passes with no new errors
- [ ] `pnpm lint` passes with no new errors
- [ ] Package-specific tests all pass:
  - [ ] `pnpm --filter @fennec/utils test` passes
  - [ ] `pnpm --filter @fennec/daemon test` passes
  - [ ] `pnpm --filter @fennec-api test` passes (if separate)
- [ ] No test failures introduced by these fixes
- [ ] No regressions in existing functionality

### Code Quality

- [ ] All changes follow Fennec conventions and style
- [ ] Code is properly commented and documented
- [ ] No console errors, warnings, or debug logging left in code
- [ ] Fixes are minimal and focused on the specific issue
- [ ] Changes don't introduce technical debt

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

- [ ] Developer: Story implementation complete
- [ ] Code review: All changes reviewed and approved
- [ ] QA: Verification steps executed and passed
- [ ] Owner: Story accepted as complete

## Notes

- Each fix should be isolated to maintain traceability
- Document any unexpected issues or edge cases encountered
- Coordinate with other teams if changes affect shared infrastructure
