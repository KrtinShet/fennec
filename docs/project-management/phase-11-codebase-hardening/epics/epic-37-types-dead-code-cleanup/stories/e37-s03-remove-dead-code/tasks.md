# E37-S03 Tasks - Remove Dead Code

## T1: Remove ORPC Dead Code and Dependencies

**Status**: Not Started

Remove unused ORPC client implementation and dependencies:

**Files to Modify:**

- `apps/cli/src/lib/client.ts` — Remove getORPCClient function
- `apps/cli/package.json` — Remove @orpc/client and @fennec/cli-api-contract
- `packages/cli-api-contract/` — Consider if package can be deleted entirely

**Tasks:**

- [ ] Open `apps/cli/src/lib/client.ts`
- [ ] Find getORPCClient function and related ORPC imports
- [ ] Check if getORPCClient is used anywhere:
  ```bash
  grep -r "getORPCClient" apps/cli/
  grep -r "from.*client" apps/cli/ | grep -v node_modules
  ```
- [ ] Delete getORPCClient function and ORPC-related imports
- [ ] Open `apps/cli/package.json`
- [ ] Remove `@orpc/client` dependency
- [ ] Remove `@fennec/cli-api-contract` dependency
- [ ] Check if `packages/cli-api-contract/` is used elsewhere:
  ```bash
  grep -r "cli-api-contract" . --exclude-dir=node_modules
  ```
- [ ] If not used, mark for deletion or delete directory
- [ ] Verify no broken imports in remaining code
- [ ] Run `pnpm install` to update lock file

**Checklist:**

- [ ] getORPCClient function removed
- [ ] ORPC imports removed from cli/src/lib/client.ts
- [ ] @orpc/client removed from package.json
- [ ] @fennec/cli-api-contract removed from package.json
- [ ] No remaining references to ORPC in CLI code
- [ ] No broken imports
- [ ] `pnpm install` succeeds
- [ ] No typecheck errors from removal

---

## T2: Remove CLI Hono 501 Catch-All Route

**Status**: Not Started

Remove unused catch-all 501 handler from Hono API:

**File**: `apps/api/src/routes/cli.ts:283-292`

**Tasks:**

- [ ] Open `apps/api/src/routes/cli.ts`
- [ ] Locate lines 283-292 with catch-all 501 handler
- [ ] Review the handler:
  ```typescript
  // Example of what might be there:
  app.all("*", (c) => {
    return c.json({ error: "Not Implemented" }, 501);
  });
  ```
- [ ] Verify this is truly unused:
  - [ ] Check if tests reference this route
  - [ ] Search for callers of this endpoint
  - [ ] Verify Hono handles missing routes appropriately
- [ ] Delete the catch-all handler lines
- [ ] Verify next route is properly structured
- [ ] Test CLI routes still work as expected

**Checklist:**

- [ ] Catch-all 501 handler deleted
- [ ] Routes file properly formatted
- [ ] No dangling code or syntax errors
- [ ] Next route (if any) properly formatted
- [ ] Tests still pass for cli routes
- [ ] Hono error handling still works

---

## T3: Extract Shared resolveProjectId Utility

**Status**: Not Started

Extract duplicated resolveProjectId function into shared utility:

**Duplicated In:**

- `apps/cli/src/commands/thread.ts`
- `apps/cli/src/commands/task.ts`
- `apps/cli/src/commands/status.ts`

**Tasks:**

- [ ] Open each file to examine resolveProjectId implementations:
  ```bash
  grep -A10 "function resolveProjectId\|const resolveProjectId" apps/cli/src/commands/{thread,task,status}.ts
  ```
- [ ] Identify common logic and any differences
- [ ] Create shared utility file: `apps/cli/src/lib/resolve-project-id.ts`
- [ ] Extract function with proper TypeScript types
- [ ] Handle any parameter differences between implementations
- [ ] Export from lib directory
- [ ] Update imports in thread.ts, task.ts, status.ts:
  ```typescript
  import { resolveProjectId } from "../lib/resolve-project-id";
  ```
- [ ] Remove local function definitions from each file
- [ ] Verify no behavioral changes
- [ ] Test with `pnpm --filter @fennec/cli test`

**Checklist:**

- [ ] `apps/cli/src/lib/resolve-project-id.ts` created with shared function
- [ ] Function properly typed and exported
- [ ] thread.ts, task.ts, status.ts updated to import from lib
- [ ] Local function definitions removed from commands
- [ ] No duplicate resolveProjectId functions remain
- [ ] CLI tests pass
- [ ] Behavior identical to before extraction

---

## T4: Extract Shared resolveRepoCredentials Utility

**Status**: Not Started

Extract duplicated resolveRepoCredentials function into shared utility:

**Duplicated In:**

- `apps/api/src/services/queue.ts`
- `apps/api/src/services/turn-processor.ts`

**Tasks:**

- [ ] Open each file to examine resolveRepoCredentials implementations:
  ```bash
  grep -A10 "function resolveRepoCredentials\|const resolveRepoCredentials" apps/api/src/services/{queue,turn-processor}.ts
  ```
- [ ] Identify common logic and any differences
- [ ] Create shared utility file: `apps/api/src/lib/resolve-repo-credentials.ts` (or extend existing lib)
- [ ] Extract function with proper TypeScript types
- [ ] Handle any parameter differences between implementations
- [ ] Export from lib directory
- [ ] Update imports in queue.ts and turn-processor.ts:
  ```typescript
  import { resolveRepoCredentials } from "../lib/resolve-repo-credentials";
  ```
- [ ] Remove local function definitions from each service
- [ ] Verify no behavioral changes
- [ ] Verify type safety maintained
- [ ] Test with `pnpm --filter @fennec-api test`

**Checklist:**

- [ ] `apps/api/src/lib/resolve-repo-credentials.ts` created with shared function
- [ ] Function properly typed and exported
- [ ] queue.ts and turn-processor.ts updated to import from lib
- [ ] Local function definitions removed from services
- [ ] No duplicate resolveRepoCredentials functions remain
- [ ] API tests pass
- [ ] Behavior identical to before extraction

---

## T5: Remove Dead Web Fetcher

**Status**: Not Started

Delete unused web fetcher utility:

**File**: `apps/web/src/lib/fetcher.ts`

**Tasks:**

- [ ] Verify fetcher.ts is not used:
  ```bash
  grep -r "fetcher" apps/web/src/ --exclude-dir=node_modules | grep -v ".next"
  grep -r "from.*lib/fetcher\|import.*fetcher" apps/web/src/
  ```
- [ ] Check if any tests reference it
- [ ] Confirm no external packages import it
- [ ] Delete `apps/web/src/lib/fetcher.ts`
- [ ] Run `pnpm build` to verify no build errors
- [ ] Run `pnpm test:e2e` if applicable

**Checklist:**

- [ ] `apps/web/src/lib/fetcher.ts` deleted
- [ ] No broken imports
- [ ] Web app builds successfully
- [ ] No typecheck errors
- [ ] Tests pass

---

## T6: Remove Unused listSessions Function

**Status**: Not Started

Delete unused listSessions function from CLI manifest:

**File**: `apps/cli/src/lib/manifest.ts:90-99`

**Tasks:**

- [ ] Open `apps/cli/src/lib/manifest.ts`
- [ ] Locate listSessions function at lines 90-99
- [ ] Verify it's not used anywhere:
  ```bash
  grep -r "listSessions" apps/cli/
  grep -r "listSessions" packages/
  ```
- [ ] Check for any test references
- [ ] Delete the function and any related imports
- [ ] Ensure manifest.ts still exports required functions
- [ ] Run `pnpm --filter @fennec/cli test` to verify

**Checklist:**

- [ ] listSessions function deleted from manifest.ts
- [ ] No broken imports or references
- [ ] manifest.ts properly formatted
- [ ] CLI tests pass
- [ ] No typecheck errors

---

## T7: Fix Unused Imports

**Status**: Not Started

Remove unused imports from code:

**Known Unused Imports:**

- `apps/web/src/components/personas/persona-list.tsx:32` — `cn` import

**Tasks:**

- [ ] Open `apps/web/src/components/personas/persona-list.tsx`
- [ ] Find line 32 with unused `cn` import
- [ ] Verify `cn` is not used in the file:
  ```bash
  grep -n "cn(" apps/web/src/components/personas/persona-list.tsx
  ```
- [ ] Remove the unused import
- [ ] Search for other unused imports project-wide:
  ```bash
  # ESLint should catch these
  pnpm lint apps/web/
  ```
- [ ] Fix any other unused imports reported by linter
- [ ] Run `pnpm lint` to verify

**Checklist:**

- [ ] `cn` import removed from persona-list.tsx
- [ ] No other unused imports in file
- [ ] `pnpm lint` passes for web package
- [ ] Component still works correctly
- [ ] No typecheck errors

---

## T8: Full Verification

**Status**: Not Started

Run comprehensive build, typecheck, lint, and test verification:

**Tasks:**

- [ ] Run `pnpm build` from project root
- [ ] Verify build completes with exit code 0
- [ ] Run `pnpm typecheck` from project root
- [ ] Verify no typecheck errors
- [ ] Run `pnpm lint` from project root
- [ ] Verify no new lint errors
- [ ] Run `pnpm test` from project root
- [ ] Verify all tests pass
- [ ] Run `pnpm test:e2e` if applicable
- [ ] Document results and any issues encountered

**Checklist:**

- [ ] `pnpm build` passes (exit code 0)
- [ ] `pnpm typecheck` passes (no errors)
- [ ] `pnpm lint` passes (no new errors)
- [ ] `pnpm test` passes (all tests pass)
- [ ] No regressions from dead code removal
- [ ] No broken functionality
- [ ] Verification results documented

## Implementation Notes

- Each dead code removal should be isolated and tested separately
- Commit each removal independently for traceability
- Verify no breaking changes after each removal
- Use grep to find all references before removing code
- Document any assumptions made about usage
