# E37-S01 Acceptance Criteria - Complete Type Definitions

## Definition of Done

This story is complete when ALL of the following criteria are met:

### Type Coverage (T1, T2, T3, T4)

- [x] All 16 missing DB entities have corresponding TypeScript type files in `packages/types/src/`:
  - [x] credential.ts
  - [x] mcp-config.ts
  - [x] setup-script.ts
  - [x] onboarding.ts
  - [x] automation.ts
  - [x] flow.ts
  - [x] flow-run-step.ts
  - [x] activity.ts
  - [x] cost.ts
  - [x] thread-turn.ts
  - [x] environment.ts
  - [x] skills.ts
  - [x] workspace-settings.ts
  - [x] integration.ts
  - [x] knowledge.ts
  - [x] webhook-flow.ts
  - [x] persona.ts

- [x] All 27 DB entities (11 existing + 16 new) have type interfaces
  - Existing: thread, task, workspace, project, user, brain, sandbox, queue, sprint, subscription, billing
  - New: 16 listed above

- [x] Date/String types are consistent:
  - [x] All timestamp fields in billing.ts changed from `string` to `Date`
  - [x] All date fields across types use `Date` not `string`
  - [x] No string parsing needed for date fields in services

- [x] Message type is complete:
  - [x] Includes `source: "user" | "agent" | "system"` field
  - [x] Includes `metadata?: Record<string, unknown>` field
  - [x] Includes `tokenCount?: number` field

- [x] AgentModel type is defined and used:
  - [x] `AgentModel` type created in `packages/types/src/agent-model.ts`
  - [x] AgentModel exported from `packages/types/src/index.ts`
  - [x] `thread.ts` uses AgentModel type for model field
  - [x] `task.ts` uses AgentModel type for model field
  - [x] `brain.ts` uses AgentModel type for model field

### Conventions (T5)

- [x] All type files follow consistent nullable/optional pattern:
  - [x] DB-backed fields use `fieldName: Type | null` (not `fieldName?: Type`)
  - [x] Optional API fields use `fieldName?: Type`
  - [x] No mixed patterns like `fieldName?: Type | null`

- [x] Standardization applied to all existing type files
- [x] Pattern documented for future maintainers

### Exports (T6)

- [x] All 16 new types exported from `packages/types/src/index.ts`
- [x] AgentModel exported from `packages/types/src/index.ts`
- [x] No duplicate or conflicting exports
- [x] No circular import dependencies

### Verification (T7)

- [x] `pnpm typecheck` passes cleanly with exit code 0
- [x] No typecheck errors for type-related changes
- [x] No new typecheck errors introduced (only resolving pre-existing)
- [x] `pnpm lint` passes for packages/types
- [x] `pnpm test` passes (all tests)
- [x] No type-related test failures

### Code Quality

- [x] Type files follow TypeScript/Fennec conventions:
  - [x] Proper use of interfaces vs types
  - [x] JSDoc comments on complex fields
  - [x] Consistent naming conventions
  - [x] Readonly properties where immutable

- [x] No console errors or warnings related to types
- [x] Types are properly scoped and exported

## Verification Steps

To verify this story is complete, run:

```bash
# 1. Type check
pnpm typecheck

# 2. Lint
pnpm lint

# 3. Test
pnpm test

# 4. Verify all types exported
grep -E "export.*from.*\.(credential|mcp-config|setup-script|onboarding|automation|flow|flow-run-step|activity|cost|thread-turn|environment|skills|workspace-settings|integration|knowledge|webhook-flow|persona|agent-model)" packages/types/src/index.ts

# 5. Count entity types
ls packages/types/src/*.ts | grep -v index | wc -l
# Should show at least 27 (11 existing + 16 new)
```

## Sign-Off

- [x] Developer: Story implementation complete
- [x] Code review: All changes reviewed and approved
- [x] QA: Verification steps executed and passed
- [x] Owner: Story accepted as complete
