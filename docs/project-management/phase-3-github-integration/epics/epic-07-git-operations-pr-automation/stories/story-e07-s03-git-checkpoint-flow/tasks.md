# E07-S03: Tasks

## T1: Implement checkpoint-thread flow

- [x] Create `checkpointThread(threadId, sandbox)` orchestration function
- [x] Flow: `git add .` -> generate commit message -> `git commit` -> `git push` -> create/update PR
- [x] Skip checkpoint if `git diff --cached` is empty (no changes to commit)
- [x] Run checkpoint after every agent turn completion (hook into daemon event handler)
- [x] Log each step of the checkpoint flow for debugging

## T2: Handle merge conflicts

- [x] Detect merge conflicts during `git push` (exit code non-zero)
- [x] Attempt `git pull --rebase` to resolve simple conflicts
- [x] If rebase fails: `git rebase --abort` and report conflict to user
- [x] Create a system message in thread: "Merge conflict detected -- manual resolution required"
- [x] Store conflict status on thread record

## T3: Implement retry for failed git operations

- [x] Wrap git operations in retry logic with exponential backoff
- [x] Retry up to 3 times for transient failures (network errors, rate limits)
- [x] Do not retry for permanent failures (auth errors, merge conflicts)
- [x] Log retry attempts with error details
- [x] Report final failure to user via thread system message

## T4: Track git diff stats on thread record

- [x] Parse `git diff --stat` output to extract: files changed, insertions, deletions
- [x] Add columns to thread table: `diffFilesChanged` (int), `diffInsertions` (int), `diffDeletions` (int)
- [x] Update thread record after each successful checkpoint
- [x] Display diff stats in thread UI (e.g., "+42 -15, 3 files changed")
