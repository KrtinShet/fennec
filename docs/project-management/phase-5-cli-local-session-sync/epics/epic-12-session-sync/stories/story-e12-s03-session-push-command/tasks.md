# E12-S03: Tasks

## T1: Implement `fennec session push` command

- [ ] Add push subcommand to `apps/cli/src/commands/session.ts`
- [ ] Orchestrate the full push flow (steps T2-T8) with progress indicators
- [ ] Handle errors at each step with descriptive messages
- [ ] Support `--force` flag to skip confirmation prompts

## T2: Step 1 -- Detect session from manifest in cwd ancestry

- [ ] Walk up from current working directory looking for `.fennec` or `manifest.json`
- [ ] Also check `~/.fennec/sessions/*/repo/` to match cwd against known sessions
- [ ] Load manifest and validate it contains required fields
- [ ] Fail with helpful message if no session is detected
- [ ] Display detected session info (thread ID, branch, pulled at)

## T3: Step 2 -- Prompt to commit uncommitted changes

- [ ] Run `git status --porcelain` to detect uncommitted changes
- [ ] If changes exist, display them and prompt: "Commit these changes before pushing? (y/n)"
- [ ] If yes, run `git add -A && git commit -m "fennec: local session changes"`
- [ ] If no, warn that uncommitted changes will not be synced
- [ ] Skip prompt if `--force` flag is used (auto-commit)

## T4: Step 3 -- git push origin <branch>

- [ ] Run `git push origin <branch>` from the session repo directory
- [ ] Display push progress
- [ ] Handle push failures: upstream diverged, no remote access, network error
- [ ] Suggest `git pull --rebase` on merge conflicts
- [ ] Update manifest with new HEAD commit SHA

## T5: Step 4 -- Read local .jsonl, find entries newer than pulledAt

- [ ] Read the local .jsonl transcript file
- [ ] Parse entries and filter to those with timestamp > manifest.pulledAt
- [ ] Count new entries for progress reporting
- [ ] Handle case where .jsonl file does not exist or is empty
- [ ] Handle case where no new entries (skip sync step)

## T6: Step 5 -- POST /api/threads/:id/messages/sync -- upload new messages

- [ ] Call the transcript sync API with new message entries
- [ ] Include sessionId and commitSha in request body
- [ ] Handle API errors (auth, validation, conflict)
- [ ] Display count of synced messages
- [ ] Handle case where API rejects duplicate messages

## T7: Step 6 -- DELETE /api/threads/:id/lock -- release lock

- [ ] Call the lock release API endpoint
- [ ] Handle case where lock was already released (stale lock expired)
- [ ] Display confirmation that lock is released
- [ ] Handle API errors gracefully

## T8: Step 7 -- Update manifest with new sync state

- [ ] Update manifest.lastSyncedCommit to current HEAD
- [ ] Update manifest.lastPushedAt to current timestamp
- [ ] Write updated manifest to disk
- [ ] Display push summary: commits pushed, messages synced, lock released
