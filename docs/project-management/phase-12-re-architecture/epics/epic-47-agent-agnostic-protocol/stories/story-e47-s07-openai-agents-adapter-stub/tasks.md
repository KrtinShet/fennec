# E47-S07 Task Breakdown

## T1. Create OpenAI Agents adapter scaffold

- [ ] Create `packages/daemon/src/adapters/openai-protocol.ts` implementing `AgentRuntime`
- [ ] Implement `spawn(input: AgentInput)` that calls OpenAI Responses API with streaming
- [ ] Implement `kill(sessionId)` to cancel the API request
- [ ] Implement `getCapabilities()` declaring OpenAI Agents capabilities

## T2. Implement SSE to ProtocolEvent translation

- [ ] Parse OpenAI SSE events: `response.output_item.added`, `response.content_part.delta`, `response.completed`
- [ ] Map `response.content_part.delta` → `TextDelta` protocol event
- [ ] Map `response.output_item.added` (type=function_call) → `ToolUse` protocol event
- [ ] Map completion events → `CostReport` protocol event (extract usage from response)
- [ ] Map errors → `Error` protocol event

## T3. Implement feature flag gating

- [ ] Check `FENNEC_OPENAI_AGENTS_ENABLED` environment variable
- [ ] Only register adapter in `RuntimeRegistry` when flag is truthy
- [ ] Log clear message when adapter is skipped due to missing flag
- [ ] Require `OPENAI_API_KEY` env var when flag is enabled

## T4. Declare capabilities

- [ ] `getCapabilities()` returns: `{ streaming: true, toolUse: true, imageInput: true, codeExecution: false, mcpSupport: false }`
- [ ] Declare supported models: `gpt-4o`, `gpt-4o-mini`, `o3`, etc.
- [ ] Note limitations vs. Claude: no native code execution, no MCP, different tool format

## T5. Write adapter tests

- [ ] Unit test: SSE event parsing produces correct ProtocolEvent types
- [ ] Unit test: adapter registered only when feature flag is set
- [ ] Unit test: missing API key throws clear error
- [ ] Integration test: mock OpenAI SSE stream → full protocol event sequence

---

Total Estimate: 6 hours (1.5 days)
