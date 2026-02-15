# E14-S03: Tasks

## T1: Create MCP config management in environment settings

- [x] Add MCP configuration section to environment settings page
- [x] Create form for adding MCP server entries: name, command, args, env vars
- [x] Display list of configured MCP servers with edit/delete actions
- [x] Store MCP config as JSON via environment API
- [x] Validate MCP server configuration format before saving

## T2: Implement MCP config merging -- built-in fennec MCP + user-configured MCPs

- [x] Create `packages/sandbox/src/mcp-config.ts`
- [x] Define built-in Fennec MCP server configuration (fennec-tools MCP)
- [x] Implement `mergeMcpConfig(builtIn, userDefined): MergedMcpConfig`
- [x] Handle conflicts: user config overrides built-in for same server name
- [x] Validate merged config structure matches Claude Code's expected format
- [x] Support both stdio and SSE transport types

## T3: Write merged MCP config to sandbox during setup

- [x] Update `packages/sandbox/src/setup.ts` to call MCP config builder
- [x] Fetch user's MCP config from API during sandbox setup
- [x] Generate merged config and write to `~/.claude/claude_desktop_config.json` in sandbox
- [x] Also write to agent-specific MCP config locations for non-Claude agents
- [x] Handle case where no user MCP config exists (use built-in only)

## T4: Create `packages/sandbox/src/mcp-config.ts` -- MCP configuration builder

- [x] Define `McpServerConfig` type: `{ name, command, args, env?, transport? }`
- [x] Define `McpConfig` type: `{ mcpServers: Record<string, McpServerConfig> }`
- [x] Implement `buildMcpConfig(builtIn, userDefined, agentType): McpConfig`
- [x] Handle agent-specific config format differences
- [x] Export builder function and types
