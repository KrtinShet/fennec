# E27-S02 Task Breakdown

## T1: Sandbox Binary Deployment

- [x] Modify `packages/sandbox/src/setup.ts` — copy `mcp-server.mjs` to `/opt/fennec/mcp-server.mjs` in sandbox during provisioning (alongside `daemon.mjs`)
- [x] Modify `containers/base/Dockerfile` — add `COPY` instruction for `mcp-server.mjs` to `/opt/fennec/`
- [x] Ensure `mcp-server.mjs` has executable permissions in the sandbox
- [x] Verify binary is accessible at `/opt/fennec/mcp-server.mjs` after sandbox provisioning

## T2: Daemon MCP Config Generation

- [x] Modify `packages/daemon/src/daemon.ts` — before spawning agent harness, write MCP config JSON to `/tmp/fennec-mcp-config.json`
- [x] MCP config structure:
  ```json
  {
    "mcpServers": {
      "fennec": {
        "command": "node",
        "args": ["/opt/fennec/mcp-server.mjs"],
        "env": {
          "FENNEC_API_URL": "<api-url>",
          "FENNEC_TOKEN": "<daemon-token>",
          "FENNEC_THREAD_ID": "<thread-id>",
          "FENNEC_PROJECT_ID": "<project-id>",
          "FENNEC_WORKSPACE_ID": "<workspace-id>"
        }
      }
    }
  }
  ```
- [x] Populate env vars from daemon's own context (thread, project, workspace IDs from the dispatch message)
- [x] Use daemon's own token (`FENNEC_TOKEN`) for MCP server auth — both daemon and MCP server authenticate the same way

## T3: Daemon Shared Schema Update

- [x] Modify `packages/daemon/src/shared.ts` — add `mcpConfigPath` field to daemon message schema
- [x] Config path defaults to `/tmp/fennec-mcp-config.json`
- [x] Add MCP config write status to daemon startup logging

## T4: Harness Adapter MCP Integration

- [x] Modify each harness adapter (Claude, Codex, etc.) to pass `--mcp-config /tmp/fennec-mcp-config.json` when spawning the agent process
- [x] Adapter reads `mcpConfigPath` from daemon config and appends it to the agent spawn args
- [x] Only pass `--mcp-config` if the config file exists (graceful fallback if MCP server not deployed)
- [x] Verify the agent process receives and loads the MCP config on startup

## T5: Testing

- [x] Test: daemon writes valid MCP config JSON before spawning agent
- [x] Test: MCP config contains correct env vars (API URL, token, thread/project/workspace IDs)
- [x] Test: harness adapter includes `--mcp-config` flag in agent spawn args
- [x] Test: sandbox provisioning places `mcp-server.mjs` at `/opt/fennec/`
- [x] Test: end-to-end — agent spawned in sandbox can call `fennec_get_context` via MCP and receive valid response

---

Total Estimate: 3 days
