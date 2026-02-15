# E12-S02: Tasks

## T1: Implement `fennec session pull <thread-id>` command

- [x] Create `apps/cli/src/commands/session.ts` with Commander subcommands
- [x] Accept `thread-id` as positional argument
- [x] Validate that user is authenticated (fail early with helpful message)
- [x] Orchestrate the full pull flow (steps T2-T8) with progress indicators
- [x] Handle errors at each step with rollback (release lock on failure)

## T2: Step 1 -- Validate auth, check thread access

- [x] Load config and verify token is present
- [x] GET `/api/threads/:id` to verify thread exists and user has access
- [x] Check thread status is eligible for pull (not "working", not "booting")
- [x] Display thread info (title, status, branch) before proceeding
- [x] Prompt user to confirm pull (y/n)

## T3: Step 2 -- POST /api/threads/:id/lock -- acquire local lock

- [x] Call lock API endpoint
- [x] Handle 409 Conflict: thread is working or already locked
- [x] Display lock confirmation with expiry time
- [x] Store lock state in local session context for rollback

## T4: Step 3 -- GET /api/threads/:id/session -- fetch full session payload

- [x] Call session API endpoint
- [x] Receive: sessionId, messages[], branch, repositoryUrl, agentConfig
- [x] Validate response contains required fields
- [x] Store session payload for subsequent steps

## T5: Step 4 -- Git clone or fetch+checkout branch

- [x] Create `apps/cli/src/lib/git.ts` with git helper functions
- [x] If `~/.fennec/sessions/<thread-id>/repo/` does not exist, `git clone <repositoryUrl>`
- [x] If repo already exists, `git fetch origin && git checkout <branch>`
- [x] Handle SSH vs HTTPS repository URLs
- [x] Display progress during clone/fetch
- [x] Handle clone failures (invalid repo, no access, network error)

## T6: Step 5 -- Convert messages to .jsonl, write to Claude projects directory

- [x] Create `apps/cli/src/lib/transcript.ts` with conversion functions
- [x] Convert API message format to Claude Code .jsonl format
- [x] Compute project hash from repository path
- [x] Write .jsonl file to `~/.claude/projects/<hash>/<sessionId>.jsonl`
- [x] Create directories if they do not exist
- [x] Preserve message ordering and timestamps

## T7: Step 6 -- Write manifest to ~/.fennec/sessions/<thread-id>/manifest.json

- [x] Define manifest schema: `{ threadId, sessionId, branch, pulledAt, lastSyncedCommit, apiEndpoint, repoPath }`
- [x] Capture current HEAD commit as `lastSyncedCommit`
- [x] Write manifest to `~/.fennec/sessions/<thread-id>/manifest.json`
- [x] Create session directory if it does not exist

## T8: Step 7 -- Print instructions

- [x] Print the repo path: `cd ~/.fennec/sessions/<thread-id>/repo`
- [x] Print the resume command: `claude --resume <sessionId>`
- [x] Print session status command: `fennec session status`
- [x] Use Ink formatting for clear, copy-pasteable output
