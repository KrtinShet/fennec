# E37-S01 Acceptance Criteria - Complete Type Definitions

## Definition of Done

This story is complete when ALL of the following criteria are met:

### Type Coverage (T1, T2, T3, T4)

- [ ] All 16 missing DB entities have corresponding TypeScript type files in `packages/types/src/`:
  - [ ] credential.ts
  - [ ] mcp-config.ts
  - [ ] setup-script.ts
  - [ ] onboarding.ts
  - [ ] automation.ts
  - [ ] flow.ts
  - [ ] flow-run-step.ts
  - [ ] activity.ts
  - [ ] cost.ts
  - [ ] thread-turn.ts
  - [ ] environment.ts
  - [ ] skills.ts
  - [ ] workspace-settings.ts
  - [ ] integration.ts
  - [ ] knowledge.ts
  - [ ] webhook-flow.ts
  - [ ] persona.ts

- [ ] All 27 DB entities (11 existing + 16 new) have type interfaces
  - Existing: thread, task, workspace, project, user, brain, sandbox, queue, sprint, subscription, billing
  - New: 16 listed above

- [ ] Date/String types are consistent:
  - [ ] All timestamp fields in billing.ts changed from `string` to `Date`
  - [ ] All date fields across types use `Date` not `string`
  - [ ] No string parsing needed for date fields in services

- [ ] Message type is complete:
  - [ ] Includes `source: "user" | "agent" | "system"` field
  - [ ] Includes `metadata?: Record<string, unknown>` field
  - [ ] Includes `tokenCount?: number` field

- [ ] AgentModel type is defined and used:
  - [ ] `AgentModel` type created in `packages/types/src/agent-model.ts`
  - [ ] AgentModel exported from `packages/types/src/index.ts`
  - [ ] `thread.ts` uses AgentModel type for model field
  - [ ] `task.ts` uses AgentModel type for model field
  - [ ] `brain.ts` uses AgentModel type for model field

### Conventions (T5)

- [ ] All type files follow consistent nullable/optional pattern:
  - [ ] DB-backed fields use `fieldName: Type | null` (not `fieldName?: Type`)
  - [ ] Optional API fields use `fieldName?: Type`
  - [ ] No mixed patterns like `fieldName?: Type | null`

- [ ] Standardization applied to all existing type files
- [ ] Pattern documented for future maintainers

### Exports (T6)

- [ ] All 16 new types exported from `packages/types/src/index.ts`
- [ ] AgentModel exported from `packages/types/src/index.ts`
- [ ] No duplicate or conflicting exports
- [ ] No circular import dependencies

### Verification (T7)

- [ ] `pnpm typecheck` passes cleanly with exit code 0
- [ ] No typecheck errors for type-related changes
- [ ] No new typecheck errors introduced (only resolving pre-existing)
- [ ] `pnpm lint` passes for packages/types
- [ ] `pnpm test` passes (all tests)
- [ ] No type-related test failures

### Code Quality

- [ ] Type files follow TypeScript/Fennec conventions:
  - [ ] Proper use of interfaces vs types
  - [ ] JSDoc comments on complex fields
  - [ ] Consistent naming conventions
  - [ ] Readonly properties where immutable

- [ ] No console errors or warnings related to types
- [ ] Types are properly scoped and exported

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

- [ ] Developer: Story implementation complete
- [ ] Code review: All changes reviewed and approved
- [ ] QA: Verification steps executed and passed
- [ ] Owner: Story accepted as complete
