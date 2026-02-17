# E34 - API Server Correctness

## Summary

Fix error handling, data integrity, and resource management issues in the API server. Ensures all API endpoints return appropriate HTTP status codes, database operations maintain consistency, and resources are properly cleaned up.

## Epic Metadata

| Field            | Value                                    |
| ---------------- | ---------------------------------------- |
| **Status**       | Not Started                              |
| **Priority**     | MEDIUM                                   |
| **Sprint**       | Sprint 18                                |
| **Phase**        | Phase 11 - Codebase Hardening            |
| **Dependencies** | E31 (pipeline fixes affect API services) |
| **Start Date**   | Week 35 Day 1                            |
| **End Date**     | Week 35 Day 5                            |

## Goals

- Ensure all custom error classes extend AppError for consistent HTTP status code mapping
- Fix data integrity issues in billing, CLI thread creation, automation validation, and cron field handling
- Fix resource leaks and null-safety issues in flow engine and webhook operations

## Stories

| Story                                                      | Title                   | Days    | Status      |
| ---------------------------------------------------------- | ----------------------- | ------- | ----------- |
| [E34-S01](./stories/story-34-s01-fix-error-handling/)      | Fix Error Handling      | Day 1-2 | Not Started |
| [E34-S02](./stories/story-34-s02-fix-data-integrity/)      | Fix Data Integrity      | Day 3-5 | Not Started |
| [E34-S03](./stories/story-34-s03-fix-resource-management/) | Fix Resource Management | Day 5   | Not Started |

## Technical Context

The API server spans multiple services with inconsistent error handling and resource management:

- **Error Handling**: Some custom error classes don't extend AppError, causing generic 500 responses instead of appropriate HTTP status codes (409, 403, etc.)
- **Data Integrity**: Incorrect DB imports, missing workspace lookups, incomplete validation, and inconsistent field names cause data consistency issues
- **Resource Management**: Uncleaned timers in flow engine and missing null checks in webhook operations cause leaks and crashes

## Success Criteria

- [ ] All error classes extend AppError; HTTP status codes are correct and consistent
- [ ] Billing, CLI, automation, and flow services use correct data paths and types
- [ ] Flow engine timers are properly cleaned up; webhook operations validate existence
- [ ] All fixes have passing tests
- [ ] No new lint, typecheck, or test failures introduced

## Implementation Notes

- Fixes are scoped to specific line ranges in known files for fast, surgical changes
- Each story includes task-level acceptance criteria for verification
- Changes must maintain backward compatibility with existing API consumers
- All error responses must follow the standard `{ code: string; message: string; details?: unknown }` format
