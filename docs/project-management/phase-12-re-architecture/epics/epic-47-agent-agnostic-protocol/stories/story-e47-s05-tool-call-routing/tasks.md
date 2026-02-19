# E47-S05 Task Breakdown

## T1. Create ToolRouter class

- [ ] Create `packages/daemon/src/protocol/tool-router.ts`
- [ ] Accept tool definitions with JSON Schema for input validation
- [ ] `validateToolCall(toolUse: ToolUse): { valid: boolean, errors?: string[] }`
- [ ] `validateToolResult(toolResult: ToolResult): { valid: boolean, errors?: string[] }`

## T2. Implement tool definition registry

- [ ] Create tool registry that holds available tools per session/workspace
- [ ] Tools loaded from context compilation pipeline output (tool definitions)
- [ ] Support dynamic tool registration during agent session (MCP tools)
- [ ] Expose `getToolDefinitions(): ToolDefinition[]` for agent input construction

## T3. Implement tool format translation

- [ ] Claude: tool calls use `tool_use` blocks with structured arguments — map to/from protocol `ToolUse`
- [ ] OpenAI: tool calls use `function_call` format — map to/from protocol `ToolUse`
- [ ] Gemini: tool calls use `functionCall` format — map to/from protocol `ToolUse`
- [ ] Each adapter handles its own translation in `spawn()` implementation

## T4. Add tool call logging and metrics

- [ ] Log every tool call with: tool name, input hash, duration, success/failure
- [ ] Track tool call frequency per agent session for cost/performance analysis
- [ ] Emit `tool_use` and `tool_result` events to the protocol stream

## T5. Write tool routing tests

- [ ] Test valid tool call passes validation
- [ ] Test invalid tool call (missing required arg) fails with clear error
- [ ] Test tool result validation
- [ ] Test format translation roundtrip: protocol → Claude → protocol

---

Total Estimate: 8 hours (2 days)
