# E12-S04: Tasks

## T1: Implement `fennec session status` -- local state

- [ ] Add status subcommand to session command
- [ ] Read manifest from cwd ancestry or `~/.fennec/sessions/`
- [ ] Show local state: uncommitted file count, commits ahead of lastSyncedCommit
- [ ] Show new local transcript entries (count since pulledAt)
- [ ] Show session metadata: threadId, branch, pulledAt, sessionId

## T2: Show remote state -- lock status, thread status, last cloud activity

- [ ] Call GET `/api/threads/:id` to fetch current remote state
- [ ] Display: thread status, lock status (locked/unlocked, locked by whom)
- [ ] Display: last cloud activity timestamp
- [ ] Warn if remote lock is stale (approaching 24h expiry)
- [ ] Warn if remote thread has been modified since pull (new cloud messages)

## T3: Implement `fennec session end` -- push + set thread status

- [ ] Execute the full push flow (same as `fennec session push`)
- [ ] After push, call PATCH `/api/threads/:id` to set status = "awaiting_input"
- [ ] Display confirmation that session has ended and thread is awaiting input
- [ ] Clean up local manifest (mark as ended, do not delete repo)

## T4: Add --complete flag to `fennec session end`

- [ ] Add `--complete` option to end subcommand
- [ ] When `--complete` is passed, set thread status to "complete" instead of "awaiting_input"
- [ ] Prompt for confirmation when using `--complete` (irreversible)
- [ ] Display appropriate completion message

## T5: Handle edge cases

- [ ] Pull while already pulled: detect existing manifest, prompt to re-pull or abort
- [ ] Push with merge conflicts: detect git push failure, suggest `git pull --rebase`
- [ ] Stale lock warning: detect lock age > 20h, warn user to push soon
- [ ] No session found: display helpful message about how to pull a session
- [ ] Session with deleted remote thread: handle gracefully with cleanup option
