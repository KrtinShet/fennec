# E03-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Full pipeline integration test passes

- [ ] End-to-end test completes successfully with Docker provider
- [ ] Thread progresses through all status transitions
- [ ] Messages from agent appear in the database
- [ ] Session ID is captured for session continuity

### AC2: Error scenarios are covered

- [ ] Sandbox boot failure triggers retry and eventual error status
- [ ] Daemon crash is detected and reported
- [ ] Agent timeout triggers process cleanup
- [ ] All error scenarios result in thread `error` status with details

### AC3: Status transitions are validated

- [ ] All valid transitions are tested and pass
- [ ] Invalid transitions are rejected
- [ ] Timestamps are recorded for each transition

### AC4: Tests are reliable and repeatable

- [ ] Tests clean up after themselves (no orphaned containers)
- [ ] Tests can run in CI with Docker available
- [ ] Tests complete within 5 minutes
