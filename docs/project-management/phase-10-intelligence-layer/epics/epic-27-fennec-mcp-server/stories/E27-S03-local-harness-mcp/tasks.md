# E27-S03 Task Breakdown

## T1: MCP Config Generation for Local Use

- [x] Create `apps/cli/src/lib/mcp-config.ts` — generates temp MCP config JSON for local harness sessions
- [x] Config points to locally-installed `@fennec/mcp-server` (via `npx` or direct path) instead of `/opt/fennec/mcp-server.mjs`
- [x] Config structure mirrors sandbox config:
  ```json
  {
    "mcpServers": {
      "fennec": {
        "command": "npx",
        "args": ["@fennec/mcp-server"],
        "env": {
          "FENNEC_API_URL": "https://api.fennec.dev",
          "FENNEC_TOKEN": "<cli-auth-token>",
          "FENNEC_THREAD_ID": "<thread-id>",
          "FENNEC_PROJECT_ID": "<project-id>",
          "FENNEC_WORKSPACE_ID": "<workspace-id>"
        }
      }
    }
  }
  ```
- [x] Write config to `/tmp/fennec-mcp-config-<session-id>.json` (unique per session to avoid conflicts)
- [x] Populate `FENNEC_TOKEN` from CLI auth state (stored in `~/.fennec/config.json` or env)

## T2: Launch Command --mcp Flag

- [x] Modify `apps/cli/src/commands/launch.ts` — add `--mcp` boolean flag to `fennec launch` command
- [x] When `--mcp` is set: generate MCP config, pass `--mcp-config <path>` to the harness spawn command
- [x] When `--mcp` is not set: launch harness without MCP config (existing behavior, no regression)
- [x] Register cleanup handler to delete temp MCP config file on harness exit (SIGINT, SIGTERM, normal exit)

## T3: Harness-Specific MCP Passthrough

- [x] Claude adapter: pass `--mcp-config /tmp/fennec-mcp-config-<id>.json` to `claude` CLI command
- [x] Codex adapter: check Codex MCP support; if supported, pass config; if not, log warning and skip MCP
- [x] Document MCP support status per harness in CLI help text
- [x] Verify harness loads MCP config and agent can discover Fennec tools

## T4: Local Auth Mode in MCP Server

- [x] Modify `packages/mcp-server/src/index.ts` — support both sandbox auth (daemon token) and local auth (CLI token) via the same `FENNEC_TOKEN` env var
- [x] Local mode uses the CLI's API base URL (`http://localhost:3001/api` for dev, production URL otherwise)
- [x] Detect local vs sandbox mode via `FENNEC_API_URL` value or an explicit `FENNEC_MODE=local|sandbox` env var
- [x] Validate token against the Fennec API on startup regardless of mode

## T5: Testing

- [x] Test: `fennec launch claude --mcp` generates correct MCP config with CLI auth token
- [x] Test: MCP config file is cleaned up after harness exits
- [x] Test: MCP server in local mode authenticates via CLI token and returns valid context
- [x] Test: bidirectional sync — local agent reads tasks via `fennec_list_tasks` and creates tasks via `fennec_create_task`, both reflected in Fennec API
- [x] Test: `fennec launch claude` (without --mcp) works unchanged (no regression)

---

Total Estimate: 3 days
