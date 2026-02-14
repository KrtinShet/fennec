# E14-S03: Tasks

## T1: Create MCP config management in environment settings

- [ ] Add MCP configuration section to environment settings page
- [ ] Create form for adding MCP server entries: name, command, args, env vars
- [ ] Display list of configured MCP servers with edit/delete actions
- [ ] Store MCP config as JSON via environment API
- [ ] Validate MCP server configuration format before saving

## T2: Implement MCP config merging -- built-in fennec MCP + user-configured MCPs

- [ ] Create `packages/sandbox/src/mcp-config.ts`
- [ ] Define built-in Fennec MCP server configuration (fennec-tools MCP)
- [ ] Implement `mergeMcpConfig(builtIn, userDefined): MergedMcpConfig`
- [ ] Handle conflicts: user config overrides built-in for same server name
- [ ] Validate merged config structure matches Claude Code's expected format
- [ ] Support both stdio and SSE transport types

## T3: Write merged MCP config to sandbox during setup

- [ ] Update `packages/sandbox/src/setup.ts` to call MCP config builder
- [ ] Fetch user's MCP config from API during sandbox setup
- [ ] Generate merged config and write to `~/.claude/claude_desktop_config.json` in sandbox
- [ ] Also write to agent-specific MCP config locations for non-Claude agents
- [ ] Handle case where no user MCP config exists (use built-in only)

## T4: Create `packages/sandbox/src/mcp-config.ts` -- MCP configuration builder

- [ ] Define `McpServerConfig` type: `{ name, command, args, env?, transport? }`
- [ ] Define `McpConfig` type: `{ mcpServers: Record<string, McpServerConfig> }`
- [ ] Implement `buildMcpConfig(builtIn, userDefined, agentType): McpConfig`
- [ ] Handle agent-specific config format differences
- [ ] Export builder function and types
