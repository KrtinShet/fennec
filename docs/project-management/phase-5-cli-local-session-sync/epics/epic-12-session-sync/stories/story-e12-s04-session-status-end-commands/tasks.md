# E12-S04: Tasks

## T1: Implement `fennec session status` -- local state

- [x] Add status subcommand to session command
- [x] Read manifest from cwd ancestry or `~/.fennec/sessions/`
- [x] Show local state: uncommitted file count, commits ahead of lastSyncedCommit
- [x] Show new local transcript entries (count since pulledAt)
- [x] Show session metadata: threadId, branch, pulledAt, sessionId

## T2: Show remote state -- lock status, thread status, last cloud activity

- [x] Call GET `/api/threads/:id` to fetch current remote state
- [x] Display: thread status, lock status (locked/unlocked, locked by whom)
- [x] Display: last cloud activity timestamp
- [x] Warn if remote lock is stale (approaching 24h expiry)
- [x] Warn if remote thread has been modified since pull (new cloud messages)

## T3: Implement `fennec session end` -- push + set thread status

- [x] Execute the full push flow (same as `fennec session push`)
- [x] After push, call PATCH `/api/threads/:id` to set status = "awaiting_input"
- [x] Display confirmation that session has ended and thread is awaiting input
- [x] Clean up local manifest (mark as ended, do not delete repo)

## T4: Add --complete flag to `fennec session end`

- [x] Add `--complete` option to end subcommand
- [x] When `--complete` is passed, set thread status to "complete" instead of "awaiting_input"
- [x] Prompt for confirmation when using `--complete` (irreversible)
- [x] Display appropriate completion message

## T5: Handle edge cases

- [x] Pull while already pulled: detect existing manifest, prompt to re-pull or abort
- [x] Push with merge conflicts: detect git push failure, suggest `git pull --rebase`
- [x] Stale lock warning: detect lock age > 20h, warn user to push soon
- [x] No session found: display helpful message about how to pull a session
- [x] Session with deleted remote thread: handle gracefully with cleanup option
