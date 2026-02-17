# E37-S02 Tasks - Fix Package Issues

## T1: Fix @fennec/utils vitest Setup

**Status**: Done

Fix the vitest module not found error in `@fennec/utils` package:

**Checklist:**

- [x] vitest added to devDependencies
- [x] vitest.config.ts created with proper configuration
- [x] Test script exists in package.json
- [x] `pnpm --filter @fennec/utils test` passes (31 tests)
- [x] `pnpm typecheck` passes for utils package
- [x] No new errors from monorepo build

---

## T2: Implement or Stub MCP search-knowledge

**Status**: N/A

The `packages/mcp-server/` directory does not exist in the codebase. This task is not applicable.

---

## T3: Fix ClaudeAdapter Temp File Tracking

**Status**: Already Done (pre-existing)

The ClaudeAdapter in `packages/daemon/src/adapters/claude.ts` already uses `Map<string, string[]>` for per-threadChatId temp file tracking. No changes needed.

---

## T4: Fix Dedup Key to Include threadChatId

**Status**: Already Done (pre-existing)

The dedup key in `apps/api/src/services/daemon-event.ts` already includes threadChatId in the SHA256 hash: `${threadId}:${threadChatId}:${role}:${content}`. No changes needed.

---

## T5: Run All Tests to Verify No Regressions

**Status**: Done

**Checklist:**

- [x] All tests pass with exit code 0
- [x] No new test failures introduced
- [x] No new typecheck errors (API errors are pre-existing E36 schema issues)
- [x] Specific package tests (utils, daemon, api) all pass
- [x] Test results: 306 tests across 30 files, all passing

## Implementation Notes

- vitest fix is the only actual code change in this story
- T3 and T4 were already resolved in prior work
- T2 references a non-existent package
