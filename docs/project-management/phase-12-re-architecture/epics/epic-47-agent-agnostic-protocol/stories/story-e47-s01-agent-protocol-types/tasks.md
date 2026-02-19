# E47-S01 Task Breakdown

## T1. Design protocol input schema

- [ ] Define `AgentInput` type: systemPrompt, messages array, tool definitions, config (model, temperature, maxTokens), sessionId
- [ ] Define `AgentMessage` type for conversation history: role (user/assistant/system), content (text or structured), toolCalls
- [ ] Define `ToolDefinition` type: name, description, inputSchema (JSON Schema)
- [ ] Add to `packages/types/src/agent-protocol.ts`

## T2. Design protocol output event types

- [ ] Define `ProtocolEvent` discriminated union with types: `text_delta`, `tool_use`, `tool_result`, `error`, `cost_report`, `status_change`
- [ ] `TextDelta`: `{ type: "text_delta", content: string, sessionId?: string }`
- [ ] `ToolUse`: `{ type: "tool_use", id: string, name: string, arguments: Record<string, unknown>, sessionId?: string }`
- [ ] `ToolResult`: `{ type: "tool_result", toolUseId: string, content: string, isError: boolean }`
- [ ] `Error`: `{ type: "error", code: string, message: string, retryable: boolean }`
- [ ] `CostReport`: `{ type: "cost_report", inputTokens: number, outputTokens: number, model: string }`
- [ ] `StatusChange`: `{ type: "status_change", fromStatus: string, toStatus: string, sessionId?: string }`

## T3. Design AgentRuntime interface

- [ ] Define `AgentRuntime` interface with methods: `spawn(input: AgentInput): AsyncIterable<ProtocolEvent>`
- [ ] Add `kill(sessionId: string): Promise<void>` for process termination
- [ ] Add `getCapabilities(): AgentCapabilities` for feature negotiation
- [ ] Define `AgentCapabilities`: streaming, toolUse, imageInput, codeExecution, mcpSupport, etc.

## T4. Create Zod validation schemas

- [ ] Create `packages/daemon/src/protocol/schema.ts` with Zod schemas for all protocol types
- [ ] Add runtime validation functions: `parseProtocolEvent(data: unknown): ProtocolEvent`
- [ ] Add `validateAgentInput(data: unknown): AgentInput` for input validation
- [ ] Export schemas for use in conformance tests

## T5. Add protocol version constant

- [ ] Define `AGENT_PROTOCOL_VERSION = "1.0"` constant
- [ ] Include version in protocol event metadata
- [ ] Document versioning strategy in a comment: major = breaking, minor = additive

---

Total Estimate: 6 hours (1.5 days)
