# E12-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Pull downloads branch and transcript and acquires lock

- [ ] After pull, `~/.fennec/sessions/<thread-id>/repo/` contains the cloned repo on the correct branch
- [ ] After pull, `~/.claude/projects/<hash>/<sessionId>.jsonl` contains the transcript
- [ ] After pull, thread is locked (lockedBy = current user)
- [ ] After pull, manifest.json exists with correct metadata

### AC2: User can immediately run `claude --resume` after pull

- [ ] The printed `claude --resume <sessionId>` command works without additional setup
- [ ] Claude Code loads the conversation history from the .jsonl file
- [ ] The working directory is the correct repo with the correct branch checked out

### AC3: Pull handles errors gracefully

- [ ] Pull fails with clear message if thread is currently working
- [ ] Pull fails with clear message if thread is locked by another user
- [ ] If pull fails mid-way, the lock is released (rollback)
- [ ] Network errors produce actionable error messages

### AC4: Re-pull updates existing session

- [ ] Pulling a thread that was already pulled prompts to confirm re-pull
- [ ] Re-pull fetches latest branch changes and updated transcript
- [ ] Re-pull warns about unsynced local changes
