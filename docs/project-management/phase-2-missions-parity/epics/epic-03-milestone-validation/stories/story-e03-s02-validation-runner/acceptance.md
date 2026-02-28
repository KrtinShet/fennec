# E03-S02 Acceptance Criteria

- [ ] Validation runs automatically when milestone reaches `validating` state
- [ ] Changes from all tasks in milestone are merged into validation worktree
- [ ] Merge conflicts are detected and reported as validation failure
- [ ] Build and test commands execute on merged result
- [ ] Validation result stored in milestone record
- [ ] Passed validation transitions milestone to `passed`
- [ ] Failed validation triggers orchestrator brain for recovery
- [ ] Validation worktree cleaned up after completion

## Verification Notes

- Complete all tasks in a milestone, verify validation triggers automatically
- Intentionally introduce a merge conflict, verify it's caught
- Verify build/test output captured in validation result
