# E03-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Full pipeline integration test passes

- [x] End-to-end test completes successfully with Docker provider
- [x] Thread progresses through all status transitions
- [x] Messages from agent appear in the database
- [x] Session ID is captured for session continuity

### AC2: Error scenarios are covered

- [x] Sandbox boot failure triggers retry and eventual error status
- [x] Daemon crash is detected and reported
- [x] Agent timeout triggers process cleanup
- [x] All error scenarios result in thread `error` status with details

### AC3: Status transitions are validated

- [x] All valid transitions are tested and pass
- [x] Invalid transitions are rejected
- [x] Timestamps are recorded for each transition

### AC4: Tests are reliable and repeatable

- [x] Tests clean up after themselves (no orphaned containers)
- [x] Tests can run in CI with Docker available
- [x] Tests complete within 5 minutes
