# E30-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: E2E test suite covers all Phase 10 critical journeys

- [x] At least 20 E2E test cases exist covering intelligence, CLI, skills, flows, personas, and templates
- [x] Tests use mock agent execution for deterministic results
- [x] At least 1 smoke test uses real agent execution

### AC2: All E2E tests pass

- [x] Test suite runs to completion without failures
- [x] Tests are not flaky (pass consistently across 3 consecutive runs)

### AC3: E2E tests run in CI

- [x] GitHub Actions workflow runs E2E tests on every PR
- [x] Test results are reported in the PR checks
- [x] Total E2E suite completes in under 10 minutes
