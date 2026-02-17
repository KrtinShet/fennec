# E36-S02 - Acceptance Criteria

## Acceptance Requirement

All timestamps use timezone-aware type. Financial amounts use arbitrary precision (`numeric` type). Workspace member uniqueness is enforced at the database level.

## Verification Checklist

### Timestamp Standardization

- [x] All timestamp columns in thread.ts use `{ withTimezone: true }`
- [x] All timestamp columns in task.ts use `{ withTimezone: true }`
- [x] All timestamp columns in workspace.ts use `{ withTimezone: true }`
- [x] All timestamp columns in project.ts use `{ withTimezone: true }`
- [x] All timestamp columns in sprint.ts use `{ withTimezone: true }`
- [x] All timestamp columns in credential.ts use `{ withTimezone: true }`
- [x] All timestamp columns in skills.ts use `{ withTimezone: true }`
- [x] All timestamp columns in personas.ts use `{ withTimezone: true }`
- [x] All timestamp columns in knowledge.ts use `{ withTimezone: true }`
- [x] All timestamp columns in integration.ts use `{ withTimezone: true }`
- [x] All timestamp columns in automation.ts use `{ withTimezone: true }`

### Financial Type Fixes

- [x] All USD amount columns in cost.ts use `numeric` type
- [x] All USD amount columns in billing.ts use `numeric` type
- [x] budgetDailyUsd in workspace.ts uses `numeric` type
- [x] budgetWeeklyUsd in workspace.ts uses `numeric` type
- [x] budgetMonthlyUsd in workspace.ts uses `numeric` type
- [x] Numeric precision/scale allows for required range and precision

### Workspace Member Constraint

- [x] Unique index added: `workspace_member_workspace_user_idx`
- [x] Index applies to (workspaceId, userId) columns
- [x] Constraint prevents duplicate memberships

### Database Push

- [x] `pnpm db:push` executed successfully
- [x] No schema conflicts or errors encountered
- [x] All changes applied to production database
- [x] Schema verified in db:studio or via direct query
- [x] Database accepts timezone-aware datetime values
- [x] Database correctly stores numeric financial values

## Test Criteria

- [x] Inserting duplicate workspace member pair fails with unique constraint error
- [x] Timestamp values correctly preserve timezone information across write/read cycle
- [x] Financial amounts maintain precision (2 decimal places) without rounding errors
- [x] Date queries using timezone functions work correctly

## Success Definition

The database schema is now correct and consistent:

- **Timestamps**: All properly handle multi-timezone scenarios
- **Financial Data**: Maintain precision required for billing and budgeting
- **Data Integrity**: Member relationships enforced at database level
