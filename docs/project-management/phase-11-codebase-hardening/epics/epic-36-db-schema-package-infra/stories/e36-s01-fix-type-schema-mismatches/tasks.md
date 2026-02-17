# E36-S01 - Tasks

## T1: Fix ThreadStatus enum

**Location**: Compare `packages/db/src/schema/thread.ts:30-37` and `packages/types/src/thread.ts:1-8`

**Issue**: The enum definitions may not align (ThreadStatus type may include "deleted" that's not in the DB enum or vice versa).

**Resolution Options**:

1. Add "deleted" to the DB enum in `packages/db/src/schema/thread.ts`
2. Or remove "deleted" from `packages/types/src/thread.ts` if it's only in types

**Verification**: After fix, `pnpm typecheck` should pass.

- [ ] Reviewed both enum definitions
- [ ] Aligned enum values between DB and types
- [ ] Verified consistency

---

## T2: Fix Sprint type

**Location**: `packages/types/src/sprint.ts`

**Issue**: Sprint type is missing `workspaceId: string` field.

**Resolution**: Add `workspaceId: string` to the Sprint interface in `packages/types/src/sprint.ts`.

**Why**: Sprints belong to workspaces; the type should reflect this relationship.

**Verification**: Type should match DB schema in `packages/db/src/schema/sprint.ts`.

- [ ] Added `workspaceId: string` to Sprint interface
- [ ] Verified alignment with DB schema
- [ ] Checked all usages don't break

---

## T3: Fix Workspace type

**Location**: `packages/types/src/workspace.ts`

**Issue**: Workspace type is missing several fields that exist in the DB schema:

- `description: string | null`
- `accentColor: string | null`
- `budgetDailyUsd: number | null`
- `budgetWeeklyUsd: number | null`
- `budgetMonthlyUsd: number | null`
- `budgetHardStop: boolean`
- `budgetAutoDowngrade: boolean`

**Resolution**: Add all missing fields to the Workspace interface.

**Verification**: Type should match DB schema in `packages/db/src/schema/workspace.ts`.

- [ ] Added `description: string | null`
- [ ] Added `accentColor: string | null`
- [ ] Added `budgetDailyUsd: number | null`
- [ ] Added `budgetWeeklyUsd: number | null`
- [ ] Added `budgetMonthlyUsd: number | null`
- [ ] Added `budgetHardStop: boolean`
- [ ] Added `budgetAutoDowngrade: boolean`
- [ ] Verified alignment with DB schema

---

## T4: Fix Project type

**Location**: `packages/types/src/project.ts`

**Issue**: Project type is missing `status` field.

**Resolution**: Add `status: "active" | "archived"` to the Project interface.

**Why**: Projects can be archived; the type should reflect this state.

**Verification**: Type should match DB schema in `packages/db/src/schema/project.ts`.

- [ ] Added `status: "active" | "archived"` to Project interface
- [ ] Verified alignment with DB schema
- [ ] Checked all usages handle the field

---

## T5: Fix Repository type

**Location**: `packages/types/src/repository.ts` and `packages/db/src/schema/repository.ts`

**Issue**: `defaultBranch` field nullability may not align between type and schema.

**Resolution**:

1. Check if `defaultBranch` is nullable in DB schema
2. Update type to match (either `string` or `string | null`)

**Verification**: Type should match DB schema.

- [ ] Checked DB schema nullability for `defaultBranch`
- [ ] Updated type to match schema
- [ ] Verified consistency

---

## T6: Fix Message type

**Location**: `packages/types/src/message.ts`

**Issue**: Message type is missing fields:

- `metadata: Record<string, any> | null`
- `source: "user" | "agent" | "system" | null`
- `agentSessionId: string | null`

**Resolution**: Add all missing fields to the Message interface.

**Verification**: Type should match DB schema in `packages/db/src/schema/message.ts`.

- [ ] Added `metadata: Record<string, any> | null`
- [ ] Added `source: "user" | "agent" | "system" | null`
- [ ] Added `agentSessionId: string | null`
- [ ] Verified alignment with DB schema

---

## T7: Run typecheck verification

**Command**: `pnpm typecheck`

**Expected**: All type checks pass with no errors.

**If failures occur**:

1. Review error messages for remaining type-schema mismatches
2. Fix in the relevant type file
3. Re-run typecheck

- [ ] Ran `pnpm typecheck`
- [ ] All checks pass
- [ ] No type-schema mismatch errors remaining
