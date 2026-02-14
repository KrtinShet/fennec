# E07-S03: Tasks

## T1: Implement checkpoint-thread flow

- [ ] Create `checkpointThread(threadId, sandbox)` orchestration function
- [ ] Flow: `git add .` -> generate commit message -> `git commit` -> `git push` -> create/update PR
- [ ] Skip checkpoint if `git diff --cached` is empty (no changes to commit)
- [ ] Run checkpoint after every agent turn completion (hook into daemon event handler)
- [ ] Log each step of the checkpoint flow for debugging

## T2: Handle merge conflicts

- [ ] Detect merge conflicts during `git push` (exit code non-zero)
- [ ] Attempt `git pull --rebase` to resolve simple conflicts
- [ ] If rebase fails: `git rebase --abort` and report conflict to user
- [ ] Create a system message in thread: "Merge conflict detected -- manual resolution required"
- [ ] Store conflict status on thread record

## T3: Implement retry for failed git operations

- [ ] Wrap git operations in retry logic with exponential backoff
- [ ] Retry up to 3 times for transient failures (network errors, rate limits)
- [ ] Do not retry for permanent failures (auth errors, merge conflicts)
- [ ] Log retry attempts with error details
- [ ] Report final failure to user via thread system message

## T4: Track git diff stats on thread record

- [ ] Parse `git diff --stat` output to extract: files changed, insertions, deletions
- [ ] Add columns to thread table: `diffFilesChanged` (int), `diffInsertions` (int), `diffDeletions` (int)
- [ ] Update thread record after each successful checkpoint
- [ ] Display diff stats in thread UI (e.g., "+42 -15, 3 files changed")
