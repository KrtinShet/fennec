# E47-S05 Task Breakdown

## T1. Create ToolRouter class

- [x] Create `packages/daemon/src/protocol/tool-router.ts`
- [x] Accept tool definitions with JSON Schema for input validation
- [x] `validateToolCall(toolUse: ToolUse): { valid: boolean, errors?: string[] }`
- [x] `validateToolResult(toolResult: ToolResult): { valid: boolean, errors?: string[] }`

## T2. Implement tool definition registry

- [x] Create tool registry that holds available tools per session/workspace
- [x] Tools loaded from context compilation pipeline output (tool definitions)
- [x] Support dynamic tool registration during agent session (MCP tools)
- [x] Expose `getToolDefinitions(): ToolDefinition[]` for agent input construction

## T3. Implement tool format translation

- [x] Claude: tool calls use `tool_use` blocks with structured arguments — map to/from protocol `ToolUse`
- [x] OpenAI: tool calls use `function_call` format — map to/from protocol `ToolUse`
- [x] Gemini: tool calls use `functionCall` format — map to/from protocol `ToolUse`
- [x] Each adapter handles its own translation in `spawn()` implementation

## T4. Add tool call logging and metrics

- [x] Log every tool call with: tool name, input hash, duration, success/failure
- [x] Track tool call frequency per agent session for cost/performance analysis
- [x] Emit `tool_use` and `tool_result` events to the protocol stream

## T5. Write tool routing tests

- [x] Test valid tool call passes validation
- [x] Test invalid tool call (missing required arg) fails with clear error
- [x] Test tool result validation
- [x] Test format translation roundtrip: protocol → Claude → protocol

---

Total Estimate: 8 hours (2 days)
