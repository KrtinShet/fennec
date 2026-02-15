# E12-S03: Tasks

## T1: Implement `fennec session push` command

- [x] Add push subcommand to `apps/cli/src/commands/session.ts`
- [x] Orchestrate the full push flow (steps T2-T8) with progress indicators
- [x] Handle errors at each step with descriptive messages
- [x] Support `--force` flag to skip confirmation prompts

## T2: Step 1 -- Detect session from manifest in cwd ancestry

- [x] Walk up from current working directory looking for `.fennec` or `manifest.json`
- [x] Also check `~/.fennec/sessions/*/repo/` to match cwd against known sessions
- [x] Load manifest and validate it contains required fields
- [x] Fail with helpful message if no session is detected
- [x] Display detected session info (thread ID, branch, pulled at)

## T3: Step 2 -- Prompt to commit uncommitted changes

- [x] Run `git status --porcelain` to detect uncommitted changes
- [x] If changes exist, display them and prompt: "Commit these changes before pushing? (y/n)"
- [x] If yes, run `git add -A && git commit -m "fennec: local session changes"`
- [x] If no, warn that uncommitted changes will not be synced
- [x] Skip prompt if `--force` flag is used (auto-commit)

## T4: Step 3 -- git push origin <branch>

- [x] Run `git push origin <branch>` from the session repo directory
- [x] Display push progress
- [x] Handle push failures: upstream diverged, no remote access, network error
- [x] Suggest `git pull --rebase` on merge conflicts
- [x] Update manifest with new HEAD commit SHA

## T5: Step 4 -- Read local .jsonl, find entries newer than pulledAt

- [x] Read the local .jsonl transcript file
- [x] Parse entries and filter to those with timestamp > manifest.pulledAt
- [x] Count new entries for progress reporting
- [x] Handle case where .jsonl file does not exist or is empty
- [x] Handle case where no new entries (skip sync step)

## T6: Step 5 -- POST /api/threads/:id/messages/sync -- upload new messages

- [x] Call the transcript sync API with new message entries
- [x] Include sessionId and commitSha in request body
- [x] Handle API errors (auth, validation, conflict)
- [x] Display count of synced messages
- [x] Handle case where API rejects duplicate messages

## T7: Step 6 -- DELETE /api/threads/:id/lock -- release lock

- [x] Call the lock release API endpoint
- [x] Handle case where lock was already released (stale lock expired)
- [x] Display confirmation that lock is released
- [x] Handle API errors gracefully

## T8: Step 7 -- Update manifest with new sync state

- [x] Update manifest.lastSyncedCommit to current HEAD
- [x] Update manifest.lastPushedAt to current timestamp
- [x] Write updated manifest to disk
- [x] Display push summary: commits pushed, messages synced, lock released
