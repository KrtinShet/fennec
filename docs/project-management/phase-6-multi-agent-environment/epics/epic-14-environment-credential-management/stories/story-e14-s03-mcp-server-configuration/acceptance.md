# E14-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can configure custom MCP servers

- [ ] MCP server entries can be added with name, command, args, and env vars
- [ ] Existing MCP configurations can be edited and deleted
- [ ] Configuration format is validated before saving

### AC2: Configs merge with built-in tools

- [ ] Built-in Fennec MCP tools are always present in the merged config
- [ ] User-defined MCP servers are added alongside built-in tools
- [ ] User config can override built-in servers by name

### AC3: Agents can use MCP tools in sandbox

- [ ] Merged MCP config is written to the correct location in the sandbox
- [ ] Claude Code can discover and use both built-in and user-defined MCP servers
- [ ] MCP tools appear in agent tool use output
