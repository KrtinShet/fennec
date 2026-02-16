# E25-S02 Task Breakdown

## T1: Launch Command Scaffolding

- [x] Create `apps/cli/src/commands/launch.ts` with `fennec launch <harness>` command
- [x] Options: `--thread <id>`, `--project <id>`, `--workspace <id>`, `--model <model>`, `--no-sync`, `--mcp`
- [x] Passthrough args support: `fennec launch claude -- --dangerously-skip-permissions`
- [x] Validate harness is installed via detection utility, error with helpful message if not

## T2: Context Preparation

- [x] If `--thread`: acquire lock via `POST /threads/:id/lock`, fetch thread context (messages, project, repo)
- [x] If `--project` (no thread): create a new thread in the project, acquire lock
- [x] If neither: use default workspace/project from CLI config
- [x] Build Fennec context string: workspace name, project name, repo info, recent thread messages
- [x] Write context to a temp file for injection into harness system prompt (`--append-system-prompt` for Claude, equivalent for others)

## T3: Interactive Spawn

- [x] Build the harness command using adapter pattern (but interactive, NOT headless):
  - Remove `-p` / `--pipe` flags (allow interactive TTY)
  - Remove `--output-format stream-json` (breaks TTY)
  - Keep `--resume <sessionId>` if thread has existing session
  - Keep `--model`, `--mcp-config` if applicable
  - Keep `--append-system-prompt` with Fennec context
- [x] Spawn with `child_process.spawn` using `stdio: 'inherit'` for full TTY passthrough
- [x] Handle SIGINT/SIGTERM gracefully — propagate to child process

## T4: Post-Session Sync

- [x] On harness exit (process close event): scan for new `.jsonl` transcript files created since launch
- [x] Parse `session_id` from the newest matching transcript file
- [x] Update thread's `sessionId` via API
- [x] Sync new transcript entries via `POST /threads/:id/messages/sync` (reuse existing session sync infrastructure)
- [x] Release thread lock via `DELETE /threads/:id/lock`
- [x] Write/update session manifest for future `--resume` support

## T5: Testing

- [x] Unit test: command builds correct harness spawn arguments (interactive, not headless)
- [x] Unit test: context preparation fetches and formats thread/project info
- [x] Integration test: launch with mocked harness binary → verify lock acquired, transcript synced, lock released

---

Total Estimate: 4 days
