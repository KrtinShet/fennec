# E34-S01 - Fix Error Handling

## Summary

Ensure all custom error classes extend AppError so that correct HTTP status codes (409 for conflicts, 403 for forbidden, etc.) are returned instead of generic 500 errors. This involves fixing error definitions in thread and flow services, adding try/catch blocks to all flow route handlers, and verifying HTTP status codes with tests.

## Story Metadata

| Field          | Value                        |
| -------------- | ---------------------------- |
| **Status**     | Not Started                  |
| **Epic**       | E34 - API Server Correctness |
| **Sprint**     | Sprint 18                    |
| **Assignee**   | TBD                          |
| **Start Date** | Week 35 Day 1                |
| **End Date**   | Week 35 Day 2                |
| **Complexity** | MEDIUM                       |

## Goal

Fix error handling across thread service, flow service, and flow routes so that custom errors extend AppError with appropriate HTTP status codes, and all route handlers properly catch and propagate errors through handleError().

## Technical Context

The API server has several issues:

1. **Thread Service** (line 129-143): Defines local ConflictError and ForbiddenError instead of importing from `../lib/errors`
2. **Flow Engine** (line 37-60): Flow-specific error classes don't extend AppError
3. **Flow Routes** (13 handlers): Missing try/catch blocks to properly handle errors
4. **Error Propagation**: Unhandled errors return 500 instead of semantically correct status codes

## Tasks

See [tasks.md](./tasks.md) for detailed task breakdown.

## Acceptance Criteria

See [acceptance.md](./acceptance.md) for detailed acceptance criteria.

## Implementation Approach

1. Import ConflictError and ForbiddenError in thread service
2. Make flow engine errors extend AppError with correct status codes
3. Wrap all 13 flow route handlers in try/catch with handleError()
4. Add tests verifying correct HTTP status codes for each error type
5. Verify no lint or typecheck failures

## Dependencies

- None (this story is independent)

## Related Files

- `apps/api/src/services/thread.ts` (lines 129-143)
- `apps/api/src/services/flow-engine.ts` (lines 37-60)
- `apps/api/src/routes/flow.ts` (all handlers)
- `apps/api/src/lib/errors.ts` (error definitions)
