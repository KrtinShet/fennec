# E27-S02 Acceptance Criteria

## Outcome-Based Criteria

### AC1: MCP server binary is deployed to sandbox alongside daemon

- [x] Sandbox provisioning copies `mcp-server.mjs` to `/opt/fennec/mcp-server.mjs`
- [x] Binary is present and executable in all sandbox providers (Docker, E2B, Daytona)
- [x] Base Docker container image includes `mcp-server.mjs` at `/opt/fennec/`

### AC2: Daemon writes valid MCP config before spawning agent

- [x] Daemon generates `/tmp/fennec-mcp-config.json` before the agent process starts
- [x] Config follows the standard MCP server configuration schema
- [x] Config includes correct `FENNEC_API_URL`, `FENNEC_TOKEN`, `FENNEC_THREAD_ID`, `FENNEC_PROJECT_ID`, `FENNEC_WORKSPACE_ID` env vars
- [x] Env vars are populated from the daemon's dispatch context (not hardcoded)

### AC3: Agent harness receives MCP config and loads Fennec tools

- [x] Harness adapter passes `--mcp-config /tmp/fennec-mcp-config.json` to the agent spawn command
- [x] Agent process loads the MCP config and connects to the Fennec MCP server
- [x] Agent can call any of the 6 Fennec tools during execution
- [x] If MCP config file is missing, the agent still starts without MCP tools (graceful degradation)

### AC4: Cloud agent can use Fennec tools in a live sandbox session

- [x] Agent spawned in sandbox calls `fennec_get_context` and receives current thread/project/workspace info
- [x] Agent calls `fennec_create_task` and the task appears in the Fennec API
- [x] Agent calls `fennec_send_message` and the message appears in the thread
- [x] All MCP tool calls authenticate successfully using the daemon token
