# E03-S02 Task Breakdown

## T1. Validation Runner Service

- [ ] Create `apps/daemon/src/services/validation-runner.ts`
- [ ] `ValidationRunner` class with constructor(runtimePlugin, workspacePlugin, projectStore)
- [ ] `validate(missionId, milestoneIdx)`: Main entry point
- [ ] Returns `ValidationResult`: { passed: boolean, buildOutput, testOutput, errors[], warnings[] }

## T2. Worktree Merge Strategy

- [ ] Create a dedicated validation worktree for the milestone
- [ ] For each completed task in milestone: merge task's branch into validation worktree
- [ ] Handle merge conflicts: if conflict, mark validation as failed with conflict details
- [ ] If no conflicts: proceed to build/test

## T3. Build & Test Execution

- [ ] Read project's buildCommand and testCommand from project config / scan results
- [ ] Execute buildCommand in validation worktree (capture stdout/stderr)
- [ ] If build passes: execute testCommand (capture stdout/stderr)
- [ ] Parse results: count passing/failing tests if possible
- [ ] Timeout: configurable (default 10 minutes for build, 10 minutes for tests)

## T4. Result Reporting

- [ ] Store validation result in `mission_milestones.validationResult` (jsonb)
- [ ] If passed: transition milestone to `passed`, emit `mission.milestone.validated`
- [ ] If failed: transition to `failed`, invoke orchestrator brain for recovery decision
- [ ] Create notification on failure: desktop + mission event

## T5. Cleanup

- [ ] Remove validation worktree after completion (success or failure)
- [ ] If validation passes: branches are safe to merge to base
- [ ] If validation fails: branches preserved for debugging

## T6. Tests

- [ ] Unit test: merge strategy with non-conflicting changes
- [ ] Unit test: merge strategy with conflicting changes → failure
- [ ] Unit test: build failure → correct ValidationResult
- [ ] Integration test: milestone complete → validation runs → result stored

---

Total Estimate: 2-3 days
