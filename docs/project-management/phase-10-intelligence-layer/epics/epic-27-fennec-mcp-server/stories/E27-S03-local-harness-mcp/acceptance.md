# E27-S03 Acceptance Criteria

## Outcome-Based Criteria

### AC1: `fennec launch --mcp` auto-configures the harness with Fennec MCP server

- [x] Running `fennec launch claude --mcp` generates an MCP config file and passes it to the Claude CLI via `--mcp-config`
- [x] The MCP config contains the correct CLI auth token, API URL, and context-scoped env vars
- [x] The agent harness discovers and loads all 6 Fennec tools on startup

### AC2: Local auth mode works alongside sandbox auth mode

- [x] MCP server authenticates using the CLI auth token in local mode
- [x] MCP server authenticates using the daemon token in sandbox mode
- [x] Both modes use the same `FENNEC_TOKEN` env var — no code path divergence in tool implementations
- [x] Server validates the token against the Fennec API on startup and fails with clear error if invalid

### AC3: Bidirectional sync works through local MCP

- [x] Local agent can read current thread, project, and workspace state via `fennec_get_context`
- [x] Local agent can query and filter tasks via `fennec_list_tasks`
- [x] Local agent can create tasks via `fennec_create_task` and they appear in the Fennec web UI
- [x] Local agent can send messages via `fennec_send_message` and they appear in the thread in the web UI

### AC4: Session cleanup is reliable

- [x] Temp MCP config file is deleted when the harness exits normally
- [x] Temp MCP config file is deleted on SIGINT (Ctrl+C)
- [x] Temp MCP config file is deleted on SIGTERM
- [x] Multiple concurrent `fennec launch --mcp` sessions use unique config file paths (no conflicts)

### AC5: No regression without --mcp flag

- [x] `fennec launch claude` (without `--mcp`) launches the harness without MCP config, matching existing behavior
- [x] No MCP config file is generated when `--mcp` is not set
