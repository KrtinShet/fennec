# E34-S03 - Fix Resource Management

## Summary

Fix resource leaks and null-safety issues in the API server. Specifically, clean up setTimeout timers in the flow engine when flows complete and add proper existence checks in webhook operations to prevent crashes and resource exhaustion over time.

## Story Metadata

| Field          | Value                        |
| -------------- | ---------------------------- |
| **Status**     | Not Started                  |
| **Epic**       | E34 - API Server Correctness |
| **Sprint**     | Sprint 18                    |
| **Assignee**   | TBD                          |
| **Start Date** | Week 35 Day 5                |
| **End Date**   | Week 35 Day 5                |
| **Complexity** | LOW                          |

## Goal

Fix resource leaks in flow engine timeout handling and null-safety issues in webhook operations. Ensure all timers are properly cleaned up and all database queries validate existence before operating on results.

## Technical Context

The API server has several resource management issues:

1. **Flow Timeout Timer Leak** (line 120-125): setTimeout timers set for flow timeouts are never cleared, accumulating in memory
2. **Webhook Mapping Null Check** (line 80-87): Missing null check before returning webhook mapping result
3. **Webhook Delete Check** (line 89-99): Delete operation doesn't verify resource was actually deleted

## Tasks

See [tasks.md](./tasks.md) for detailed task breakdown.

## Acceptance Criteria

See [acceptance.md](./acceptance.md) for detailed acceptance criteria.

## Implementation Approach

1. Add finally block to flow execution to clear timeout timers
2. Add null check in webhook mapping retrieval
3. Add .returning() and result check for webhook deletion
4. Add tests verifying proper cleanup
5. Verify no resource leaks over long-running scenarios

## Dependencies

- None (this story is independent)

## Related Files

- `apps/api/src/services/flow-engine.ts` (lines 120-125)
- `apps/api/src/services/webhook-flow.ts` (lines 80-99)
