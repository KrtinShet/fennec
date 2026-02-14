# E07-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Every completed agent turn results in a git commit and push

- [ ] Agent turn completion triggers checkpoint flow automatically
- [ ] Checkpoint creates a commit with AI-generated message
- [ ] Commit is pushed to remote branch
- [ ] Empty diffs (no changes) skip the checkpoint gracefully

### AC2: Conflicts are detected and reported

- [ ] Push conflicts trigger rebase attempt
- [ ] Failed rebase aborts cleanly (no corrupt git state)
- [ ] User sees a system message in thread about the conflict
- [ ] Thread continues to function after conflict report

### AC3: Failed git operations retry appropriately

- [ ] Transient failures (network) retry up to 3 times
- [ ] Permanent failures (auth, conflicts) do not retry
- [ ] Final failure is reported to the user
- [ ] Retry uses exponential backoff

### AC4: Diff stats are tracked and displayed

- [ ] Thread record stores files changed, insertions, deletions
- [ ] Stats update after each successful checkpoint
- [ ] Stats are visible in the thread UI
