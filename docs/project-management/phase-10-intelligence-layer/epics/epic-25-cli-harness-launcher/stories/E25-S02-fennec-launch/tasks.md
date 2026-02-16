# E25-S02 Task Breakdown

## T1: Launch Command Scaffolding

- [ ] Create `apps/cli/src/commands/launch.ts` with `fennec launch <harness>` command
- [ ] Options: `--thread <id>`, `--project <id>`, `--workspace <id>`, `--model <model>`, `--no-sync`, `--mcp`
- [ ] Passthrough args support: `fennec launch claude -- --dangerously-skip-permissions`
- [ ] Validate harness is installed via detection utility, error with helpful message if not

## T2: Context Preparation

- [ ] If `--thread`: acquire lock via `POST /threads/:id/lock`, fetch thread context (messages, project, repo)
- [ ] If `--project` (no thread): create a new thread in the project, acquire lock
- [ ] If neither: use default workspace/project from CLI config
- [ ] Build Fennec context string: workspace name, project name, repo info, recent thread messages
- [ ] Write context to a temp file for injection into harness system prompt (`--append-system-prompt` for Claude, equivalent for others)

## T3: Interactive Spawn

- [ ] Build the harness command using adapter pattern (but interactive, NOT headless):
  - Remove `-p` / `--pipe` flags (allow interactive TTY)
  - Remove `--output-format stream-json` (breaks TTY)
  - Keep `--resume <sessionId>` if thread has existing session
  - Keep `--model`, `--mcp-config` if applicable
  - Keep `--append-system-prompt` with Fennec context
- [ ] Spawn with `child_process.spawn` using `stdio: 'inherit'` for full TTY passthrough
- [ ] Handle SIGINT/SIGTERM gracefully — propagate to child process

## T4: Post-Session Sync

- [ ] On harness exit (process close event): scan for new `.jsonl` transcript files created since launch
- [ ] Parse `session_id` from the newest matching transcript file
- [ ] Update thread's `sessionId` via API
- [ ] Sync new transcript entries via `POST /threads/:id/messages/sync` (reuse existing session sync infrastructure)
- [ ] Release thread lock via `DELETE /threads/:id/lock`
- [ ] Write/update session manifest for future `--resume` support

## T5: Testing

- [ ] Unit test: command builds correct harness spawn arguments (interactive, not headless)
- [ ] Unit test: context preparation fetches and formats thread/project info
- [ ] Integration test: launch with mocked harness binary → verify lock acquired, transcript synced, lock released

---

Total Estimate: 4 days
