# E03-S03 Task Breakdown

## T1. Test Result Parser

- [x] Create `apps/daemon/src/services/test-result-parser.ts`
- [x] Parse Vitest output: extract test names, pass/fail status, duration
- [x] Parse Jest output (common alternative)
- [x] Parse generic TAP format as fallback
- [x] Return `TestResult[]`: { name, suite, status, duration, error? }

## T2. Test Result Storage

- [x] Add `validation_test_results` table: id, missionId, milestoneIdx, testName, suite, status (pass|fail|skip), duration, error, createdAt
- [x] Store parsed results after each validation run
- [x] Index by missionId + milestoneIdx for efficient comparison

## T3. Regression Comparison

- [x] `compareResults(missionId, milestoneA, milestoneB)`: Diff test results
- [x] Categories: new_failures (passed in A, fails in B), fixed (failed in A, passes in B), new_tests, removed_tests
- [x] Focus on `new_failures` as regressions
- [x] For milestone 0 (first), compare against base branch test results

## T4. Regression Report

- [x] Generate structured report: { regressions[], fixes[], newTests[], summary }
- [x] Each regression includes: testName, suite, error message, likely affected files (from milestone task fileScopes)
- [x] Store report in milestone's validationResult
- [x] Emit `mission.regression.detected` event with regression count

## T5. Agent-Assisted Analysis (Optional Enhancement)

- [x] Use `claude --print` to analyze regression report
- [x] Input: regression details + task file scopes + git diffs
- [x] Output: likely root cause, suggested fix approach
- [x] Store analysis in mission_events

## T6. Tests

- [x] Unit tests for Vitest output parsing
- [x] Unit tests for regression comparison logic
- [x] Integration test: milestone A passes → milestone B has regressions → report generated

---

Total Estimate: 2 days
