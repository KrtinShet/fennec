# E47-S02 Task Breakdown

## T1. Create ClaudeCliAdapter class

- [ ] Create `packages/daemon/src/adapters/claude-protocol.ts` implementing `AgentRuntime`
- [ ] Reuse existing `buildCommand()` and `parseOutput()` logic from `adapters/claude.ts`
- [ ] Implement `spawn(input: AgentInput): AsyncIterable<ProtocolEvent>` that wraps the CLI process
- [ ] Implement `kill(sessionId)` and `getCapabilities()`

## T2. Implement stream-json to ProtocolEvent translation

- [ ] Map Claude `assistant` events → `TextDelta` protocol events
- [ ] Map Claude `tool_use` events → `ToolUse` protocol events
- [ ] Map Claude `tool_result` events → `ToolResult` protocol events
- [ ] Map Claude `error` events → `Error` protocol events
- [ ] Map Claude `result` events with usage stats → `CostReport` protocol events
- [ ] Map Claude process start/stop → `StatusChange` protocol events

## T3. Implement session management

- [ ] Pass `sessionId` from `AgentInput` to Claude's `--continue` flag
- [ ] Capture new session ID from Claude's output and include in protocol events
- [ ] Handle session resumption (existing thread context)

## T4. Declare Claude capabilities

- [ ] Implement `getCapabilities()` returning: `{ streaming: true, toolUse: true, imageInput: true, codeExecution: true, mcpSupport: true }`
- [ ] Declare supported models: claude-sonnet-4-20250514, claude-opus-4-20250514, etc.

## T5. Write adapter unit tests

- [ ] Test translation of each Claude event type to the corresponding ProtocolEvent
- [ ] Test session ID passthrough
- [ ] Test error event translation (retryable vs. fatal)
- [ ] Test cost report extraction from Claude `result` events

---

Total Estimate: 8 hours (2 days)
