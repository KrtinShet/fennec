# E03-S03 Task Breakdown

## T1. Test Result Parser

- [ ] Create `apps/daemon/src/services/test-result-parser.ts`
- [ ] Parse Vitest output: extract test names, pass/fail status, duration
- [ ] Parse Jest output (common alternative)
- [ ] Parse generic TAP format as fallback
- [ ] Return `TestResult[]`: { name, suite, status, duration, error? }

## T2. Test Result Storage

- [ ] Add `validation_test_results` table: id, missionId, milestoneIdx, testName, suite, status (pass|fail|skip), duration, error, createdAt
- [ ] Store parsed results after each validation run
- [ ] Index by missionId + milestoneIdx for efficient comparison

## T3. Regression Comparison

- [ ] `compareResults(missionId, milestoneA, milestoneB)`: Diff test results
- [ ] Categories: new_failures (passed in A, fails in B), fixed (failed in A, passes in B), new_tests, removed_tests
- [ ] Focus on `new_failures` as regressions
- [ ] For milestone 0 (first), compare against base branch test results

## T4. Regression Report

- [ ] Generate structured report: { regressions[], fixes[], newTests[], summary }
- [ ] Each regression includes: testName, suite, error message, likely affected files (from milestone task fileScopes)
- [ ] Store report in milestone's validationResult
- [ ] Emit `mission.regression.detected` event with regression count

## T5. Agent-Assisted Analysis (Optional Enhancement)

- [ ] Use `claude --print` to analyze regression report
- [ ] Input: regression details + task file scopes + git diffs
- [ ] Output: likely root cause, suggested fix approach
- [ ] Store analysis in mission_events

## T6. Tests

- [ ] Unit tests for Vitest output parsing
- [ ] Unit tests for regression comparison logic
- [ ] Integration test: milestone A passes → milestone B has regressions → report generated

---

Total Estimate: 2 days
