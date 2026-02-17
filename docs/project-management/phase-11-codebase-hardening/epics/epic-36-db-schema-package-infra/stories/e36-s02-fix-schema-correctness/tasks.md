# E36-S02 - Tasks

## T1: Standardize timestamps

**Issue**: Not all timestamp columns include `{ withTimezone: true }`, leading to potential timezone conversion bugs.

**Resolution**: Add `{ withTimezone: true }` to ALL timestamp columns in these schema files:

Schema files to update:

- `packages/db/src/schema/thread.ts` - all timestamp columns
- `packages/db/src/schema/task.ts` - all timestamp columns
- `packages/db/src/schema/workspace.ts` - all timestamp columns
- `packages/db/src/schema/project.ts` - all timestamp columns
- `packages/db/src/schema/sprint.ts` - all timestamp columns
- `packages/db/src/schema/credential.ts` - all timestamp columns
- `packages/db/src/schema/skills.ts` - all timestamp columns
- `packages/db/src/schema/personas.ts` - all timestamp columns
- `packages/db/src/schema/knowledge.ts` - all timestamp columns
- `packages/db/src/schema/integration.ts` - all timestamp columns
- `packages/db/src/schema/automation.ts` - all timestamp columns

**Example fix**:

```typescript
// Before
createdAt: timestamp("created_at").notNull().defaultNow(),

// After
createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
```

**Verification**: Check each file for timestamp columns missing the option.

- [ ] Reviewed all schema files for timestamp columns
- [ ] Added `{ withTimezone: true }` to thread.ts timestamps
- [ ] Added `{ withTimezone: true }` to task.ts timestamps
- [ ] Added `{ withTimezone: true }` to workspace.ts timestamps
- [ ] Added `{ withTimezone: true }` to project.ts timestamps
- [ ] Added `{ withTimezone: true }` to sprint.ts timestamps
- [ ] Added `{ withTimezone: true }` to credential.ts timestamps
- [ ] Added `{ withTimezone: true }` to skills.ts timestamps
- [ ] Added `{ withTimezone: true }` to personas.ts timestamps
- [ ] Added `{ withTimezone: true }` to knowledge.ts timestamps
- [ ] Added `{ withTimezone: true }` to integration.ts timestamps
- [ ] Added `{ withTimezone: true }` to automation.ts timestamps

---

## T2: Fix financial amounts

**Issue**: USD amounts use `real` type which lacks the precision required for financial calculations (subject to floating-point rounding errors).

**Resolution**: Change `real` to `numeric` for all USD amount columns.

Schema files to update:

- `packages/db/src/schema/cost.ts` - all USD amount columns
- `packages/db/src/schema/billing.ts` - all USD amount columns
- `packages/db/src/schema/workspace.ts` - budget columns (`budgetDailyUsd`, `budgetWeeklyUsd`, `budgetMonthlyUsd`)

**Example fix**:

```typescript
// Before
costUsd: real("cost_usd").notNull(),

// After
costUsd: numeric("cost_usd", { precision: 10, scale: 2 }).notNull(),
```

**Why numeric(10, 2)**: Allows values up to 99,999,999.99, with exactly 2 decimal places for cents.

**Verification**: Search for `real(` in schema files for any other USD columns.

- [ ] Updated cost.ts USD amount columns to numeric
- [ ] Updated billing.ts USD amount columns to numeric
- [ ] Updated workspace.ts budget columns to numeric
- [ ] Verified precision/scale is (10, 2) or higher as needed
- [ ] Checked for any other USD columns using real type

---

## T3: Add workspace member unique constraint

**Location**: `packages/db/src/schema/workspace.ts`

**Issue**: No unique constraint on (workspaceId, userId) pair, allowing duplicate memberships.

**Resolution**: Add unique index to enforce one membership per user per workspace.

**Example fix**:

```typescript
// In the workspace member table definition
export const workspaceMember = pgTable("workspace_member", {
  // existing columns...
}, (table) => ({
  // existing indexes...
  uniqueIndex("workspace_member_workspace_user_idx").on(table.workspaceId, table.userId),
}));
```

**Verification**: Check current schema for existing constraint.

- [ ] Located workspace member table in workspace.ts
- [ ] Added unique index on (workspaceId, userId)
- [ ] Verified constraint name follows naming convention

---

## T4: Run db:push and verify

**Command**: `pnpm db:push`

**Expected**: Schema changes apply cleanly to the database.

**If conflicts occur**:

1. Check if migrations exist that conflict
2. Manually review Drizzle's proposed changes
3. Fix any issues and retry

**Post-push verification**:

1. Run `pnpm db:studio` to visually inspect schema
2. Verify timestamps have timezone info
3. Verify financial columns are numeric type
4. Verify unique constraint exists

- [ ] Ran `pnpm db:push` successfully
- [ ] No schema conflicts or errors
- [ ] All timestamps now have timezone awareness
- [ ] All USD amounts now use numeric type
- [ ] Workspace member unique constraint enforced
- [ ] Verified in db:studio or via query
