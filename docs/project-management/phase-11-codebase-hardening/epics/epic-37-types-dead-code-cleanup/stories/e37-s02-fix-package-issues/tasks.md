# E37-S02 Tasks - Fix Package Issues

## T1: Fix @fennec/utils vitest Setup

**Status**: Not Started

Fix the vitest module not found error in `@fennec/utils` package:

**File**: `packages/utils/package.json`

**Issue:**

- vitest is referenced in test files but not in devDependencies
- No vitest.config.ts file exists
- Test script missing from package.json

**Tasks:**

- [ ] Open `packages/utils/package.json`
- [ ] Add `vitest` to devDependencies (use same version as monorepo root)
- [ ] Add test script: `"test": "vitest run"`
- [ ] Create `packages/utils/vitest.config.ts`:

  ```typescript
  import { defineConfig } from "vitest/config";

  export default defineConfig({
    test: {
      globals: true,
      environment: "node",
      coverage: {
        provider: "v8",
      },
    },
  });
  ```

- [ ] Run `pnpm install` in packages/utils
- [ ] Run `pnpm --filter @fennec/utils test` to verify tests pass

**Checklist:**

- [ ] vitest added to devDependencies
- [ ] vitest.config.ts created with proper configuration
- [ ] Test script exists in package.json
- [ ] `pnpm --filter @fennec/utils test` passes
- [ ] `pnpm typecheck` passes for utils package
- [ ] No new errors from monorepo build

---

## T2: Implement or Stub MCP search-knowledge

**Status**: Not Started

Fix the MCP search-knowledge tool to return meaningful results or clear error:

**File**: `packages/mcp-server/src/tools/search-knowledge.ts`

**Current Issue:**

- Tool returns empty array instead of search results or error message
- Callers cannot tell if search failed or found no results
- No implementation of actual knowledge search

**Options:**

**Option A - Return Clear Error (if search not yet implemented):**

```typescript
return {
  content: [
    {
      type: "text",
      text: "Knowledge search is not yet implemented. Please check the codebase directly or use grep-like tools.",
    },
  ],
};
```

**Option B - Implement Basic Search (preferred):**
Implement basic text search across knowledge files:

- Search in documented knowledge files (CLAUDE.md, architecture docs, etc.)
- Return matching lines with file context
- Include relevance scoring if possible

**Tasks:**

- [ ] Open `packages/mcp-server/src/tools/search-knowledge.ts`
- [ ] Review current implementation
- [ ] Choose Option A (clear error) or Option B (implement search)
- [ ] If Option A: Add error message explaining tool not yet implemented
- [ ] If Option B:
  - [ ] Define search scope (which files to search)
  - [ ] Implement text search function
  - [ ] Return results with file path and match context
  - [ ] Add error handling for search failures
- [ ] Add JSDoc comments explaining behavior
- [ ] Test with sample search queries

**Checklist:**

- [ ] Tool no longer returns empty results
- [ ] Tool returns either error message (Option A) or meaningful results (Option B)
- [ ] Error messages are user-friendly and actionable
- [ ] Implementation tested with sample queries
- [ ] No console errors or warnings

---

## T3: Fix ClaudeAdapter Temp File Tracking

**Status**: Not Started

Fix temp file tracking to be per-invocation instead of shared:

**File**: `packages/daemon/src/adapters/claude.ts:21`

**Current Issue:**

- Temp files tracked in shared array across all invocations
- Cleanup may affect other concurrent Claude processes
- Temp files not properly isolated per thread/task

**Solution:**
Use a Map to track temp files per threadChatId:

```typescript
// Before (shared array):
const tempFiles: string[] = [];

// After (per-invocation):
const tempFilesByThread = new Map<string, string[]>();

// In handler:
const threadTempFiles = tempFilesByThread.get(threadChatId) || [];
// ... use threadTempFiles for this invocation
```

**Tasks:**

- [ ] Open `packages/daemon/src/adapters/claude.ts`
- [ ] Find temp file tracking logic around line 21
- [ ] Replace shared array with Map<string, string[]>
- [ ] Update cleanup logic to clean only this invocation's temp files
- [ ] Add cleanup on thread completion
- [ ] Ensure temp files from different threads don't interfere
- [ ] Test with concurrent thread execution

**Checklist:**

- [ ] Temp files tracked per threadChatId in Map
- [ ] Cleanup only affects current invocation's files
- [ ] No cross-thread temp file interference
- [ ] Concurrent threads can execute without cleanup conflicts
- [ ] `pnpm test` passes for daemon package
- [ ] No new error logs related to temp files

---

## T4: Fix Dedup Key to Include threadChatId

**Status**: Not Started

Fix daemon event dedup logic to properly identify duplicates:

**File**: `apps/api/src/services/daemon-event.ts:39-48`

**Current Issue:**

- Dedup key doesn't include threadChatId
- Different threads may have same message content
- Dedup incorrectly filters valid messages from different threads

**Solution:**
Include threadChatId in dedup key:

```typescript
// Before:
const key = `${event.messageId}-${event.content.substring(0, 50)}`;

// After:
const key = `${threadChatId}-${event.messageId}-${event.content.substring(0, 50)}`;
```

**Tasks:**

- [ ] Open `apps/api/src/services/daemon-event.ts`
- [ ] Find dedup logic in lines 39-48
- [ ] Review current key construction
- [ ] Add threadChatId to dedup key
- [ ] Update dedup check logic if needed
- [ ] Verify dedup still catches actual duplicates within same thread
- [ ] Test with multiple concurrent threads

**Checklist:**

- [ ] threadChatId included in dedup key
- [ ] Dedup works correctly for messages within same thread
- [ ] Different threads not incorrectly deduplicated
- [ ] `pnpm test` passes for api package
- [ ] Daemon event handling tests pass

---

## T5: Run All Tests to Verify No Regressions

**Status**: Not Started

**Tasks:**

- [ ] Run `pnpm test` from project root
- [ ] Verify all tests pass (no new failures)
- [ ] Run `pnpm test:e2e` if available
- [ ] Run package-specific tests:
  - [ ] `pnpm --filter @fennec/utils test`
  - [ ] `pnpm --filter @fennec/daemon test`
  - [ ] `pnpm --filter @fennec-api test`
- [ ] Run `pnpm typecheck` to verify no type errors
- [ ] Run `pnpm lint` to verify no lint errors
- [ ] Document any test results or failures

**Checklist:**

- [ ] All tests pass with exit code 0
- [ ] No new test failures introduced
- [ ] No new typecheck errors
- [ ] No new lint errors
- [ ] Specific package tests (utils, daemon, api) all pass
- [ ] Test results logged for reference

## Implementation Notes

- Each fix should be isolated in its own commit
- Test fixes incrementally as you complete each task
- Ensure no breaking changes to existing functionality
- Document any assumptions or decisions made during implementation
