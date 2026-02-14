# E12-S02: Tasks

## T1: Implement `fennec session pull <thread-id>` command

- [ ] Create `apps/cli/src/commands/session.ts` with Commander subcommands
- [ ] Accept `thread-id` as positional argument
- [ ] Validate that user is authenticated (fail early with helpful message)
- [ ] Orchestrate the full pull flow (steps T2-T8) with progress indicators
- [ ] Handle errors at each step with rollback (release lock on failure)

## T2: Step 1 -- Validate auth, check thread access

- [ ] Load config and verify token is present
- [ ] GET `/api/threads/:id` to verify thread exists and user has access
- [ ] Check thread status is eligible for pull (not "working", not "booting")
- [ ] Display thread info (title, status, branch) before proceeding
- [ ] Prompt user to confirm pull (y/n)

## T3: Step 2 -- POST /api/threads/:id/lock -- acquire local lock

- [ ] Call lock API endpoint
- [ ] Handle 409 Conflict: thread is working or already locked
- [ ] Display lock confirmation with expiry time
- [ ] Store lock state in local session context for rollback

## T4: Step 3 -- GET /api/threads/:id/session -- fetch full session payload

- [ ] Call session API endpoint
- [ ] Receive: sessionId, messages[], branch, repositoryUrl, agentConfig
- [ ] Validate response contains required fields
- [ ] Store session payload for subsequent steps

## T5: Step 4 -- Git clone or fetch+checkout branch

- [ ] Create `apps/cli/src/lib/git.ts` with git helper functions
- [ ] If `~/.fennec/sessions/<thread-id>/repo/` does not exist, `git clone <repositoryUrl>`
- [ ] If repo already exists, `git fetch origin && git checkout <branch>`
- [ ] Handle SSH vs HTTPS repository URLs
- [ ] Display progress during clone/fetch
- [ ] Handle clone failures (invalid repo, no access, network error)

## T6: Step 5 -- Convert messages to .jsonl, write to Claude projects directory

- [ ] Create `apps/cli/src/lib/transcript.ts` with conversion functions
- [ ] Convert API message format to Claude Code .jsonl format
- [ ] Compute project hash from repository path
- [ ] Write .jsonl file to `~/.claude/projects/<hash>/<sessionId>.jsonl`
- [ ] Create directories if they do not exist
- [ ] Preserve message ordering and timestamps

## T7: Step 6 -- Write manifest to ~/.fennec/sessions/<thread-id>/manifest.json

- [ ] Define manifest schema: `{ threadId, sessionId, branch, pulledAt, lastSyncedCommit, apiEndpoint, repoPath }`
- [ ] Capture current HEAD commit as `lastSyncedCommit`
- [ ] Write manifest to `~/.fennec/sessions/<thread-id>/manifest.json`
- [ ] Create session directory if it does not exist

## T8: Step 7 -- Print instructions

- [ ] Print the repo path: `cd ~/.fennec/sessions/<thread-id>/repo`
- [ ] Print the resume command: `claude --resume <sessionId>`
- [ ] Print session status command: `fennec session status`
- [ ] Use Ink formatting for clear, copy-pasteable output
