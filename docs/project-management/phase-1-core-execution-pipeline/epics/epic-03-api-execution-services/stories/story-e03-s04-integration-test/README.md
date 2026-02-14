# E03-S04: Execution Integration Test

## Description

End-to-end integration test that validates the full execution pipeline: create a thread, queue it, boot a Docker sandbox, run an agent, and verify that messages stream back correctly. Also tests error scenarios including sandbox boot failure, daemon crash, and agent timeout.

## Sprint

SPR-02 (Week 3 Day 5)

## Dependencies

- E03-S01, E03-S02, E03-S03 (all API services)
- E01, E02 (sandbox and daemon packages)

## Deliverables

- Integration test suite covering the full execution pipeline
- Error scenario tests

## Files Modified/Created

- `apps/api/src/__tests__/execution-pipeline.test.ts`
