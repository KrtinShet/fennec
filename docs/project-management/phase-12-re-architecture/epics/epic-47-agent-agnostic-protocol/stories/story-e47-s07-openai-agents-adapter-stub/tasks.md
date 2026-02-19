# E47-S07 Task Breakdown

## T1. Create OpenAI Agents adapter scaffold

- [x] Create `packages/daemon/src/adapters/openai-protocol.ts` implementing `AgentRuntime`
- [x] Implement `spawn(input: AgentInput)` that calls OpenAI Responses API with streaming
- [x] Implement `kill(sessionId)` to cancel the API request
- [x] Implement `getCapabilities()` declaring OpenAI Agents capabilities

## T2. Implement SSE to ProtocolEvent translation

- [x] Parse OpenAI SSE events: `response.output_item.added`, `response.content_part.delta`, `response.completed`
- [x] Map `response.content_part.delta` → `TextDelta` protocol event
- [x] Map `response.output_item.added` (type=function_call) → `ToolUse` protocol event
- [x] Map completion events → `CostReport` protocol event (extract usage from response)
- [x] Map errors → `Error` protocol event

## T3. Implement feature flag gating

- [x] Check `FENNEC_OPENAI_AGENTS_ENABLED` environment variable
- [x] Only register adapter in `RuntimeRegistry` when flag is truthy
- [x] Log clear message when adapter is skipped due to missing flag
- [x] Require `OPENAI_API_KEY` env var when flag is enabled

## T4. Declare capabilities

- [x] `getCapabilities()` returns: `{ streaming: true, toolUse: true, imageInput: true, codeExecution: false, mcpSupport: false }`
- [x] Declare supported models: `gpt-4o`, `gpt-4o-mini`, `o3`, etc.
- [x] Note limitations vs. Claude: no native code execution, no MCP, different tool format

## T5. Write adapter tests

- [x] Unit test: SSE event parsing produces correct ProtocolEvent types
- [x] Unit test: adapter registered only when feature flag is set
- [x] Unit test: missing API key throws clear error
- [x] Integration test: mock OpenAI SSE stream → full protocol event sequence

---

Total Estimate: 6 hours (1.5 days)
