# E34-S02 - Fix Data Integrity

## Summary

Fix critical data integrity issues affecting billing queries, CLI thread creation, automation validation, and cron field handling. These issues cause incorrect database lookups, missing workspace context, incomplete validation logic, and inconsistent field naming that can lead to silent failures or data corruption.

## Story Metadata

| Field          | Value                        |
| -------------- | ---------------------------- |
| **Status**     | Done                         |
| **Epic**       | E34 - API Server Correctness |
| **Sprint**     | Sprint 18                    |
| **Assignee**   | TBD                          |
| **Start Date** | Week 35 Day 3                |
| **End Date**   | Week 35 Day 5                |
| **Complexity** | MEDIUM                       |

## Goal

Fix data integrity issues in billing, CLI thread creation, automation validation, flow engine scheduling, and template handling. Ensure all database operations use correct imports, all entities are created with proper context, all validation is comprehensive, and field names are consistently used.

## Technical Context

The API server has several data integrity issues:

1. **Billing DB Import** (line 9): Imports DB from wrong package path
2. **CLI Thread Creation** (line 67): Creates threads without looking up workspace ID
3. **Automation Validation** (line 256-260): Incomplete validation when only config is provided
4. **Cron Field Mismatch** (line 660-716): Uses inconsistent field names (cron vs schedule)
5. **Template Import** (line 1): Missing or inaccessible templates package

## Tasks

See [tasks.md](./tasks.md) for detailed task breakdown.

## Acceptance Criteria

See [acceptance.md](./acceptance.md) for detailed acceptance criteria.

## Implementation Approach

1. Fix billing service DB import
2. Implement workspace ID lookup in CLI thread creation
3. Add comprehensive validation for automation config updates
4. Standardize cron/schedule field usage in flow engine
5. Handle missing templates package gracefully
6. Add tests for each fix
7. Verify no data consistency issues remain

## Dependencies

- None (this story is independent)

## Related Files

- `apps/api/src/services/billing.ts` (line 9)
- `apps/api/src/routes/cli.ts` (line 67)
- `apps/api/src/services/automation.ts` (line 256-260)
- `apps/api/src/services/flow-engine.ts` (line 660-716)
- `apps/api/src/services/template-applier.ts` (line 1)
