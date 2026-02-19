# E47-S01 Task Breakdown

## T1. Design protocol input schema

- [x] Define `AgentInput` type: systemPrompt, messages array, tool definitions, config (model, temperature, maxTokens), sessionId
- [x] Define `AgentMessage` type for conversation history: role (user/assistant/system), content (text or structured), toolCalls
- [x] Define `ToolDefinition` type: name, description, inputSchema (JSON Schema)
- [x] Add to `packages/types/src/agent-protocol.ts`

## T2. Design protocol output event types

- [x] Define `ProtocolEvent` discriminated union with types: `text_delta`, `tool_use`, `tool_result`, `error`, `cost_report`, `status_change`
- [x] `TextDelta`: `{ type: "text_delta", content: string, sessionId?: string }`
- [x] `ToolUse`: `{ type: "tool_use", id: string, name: string, arguments: Record<string, unknown>, sessionId?: string }`
- [x] `ToolResult`: `{ type: "tool_result", toolUseId: string, content: string, isError: boolean }`
- [x] `Error`: `{ type: "error", code: string, message: string, retryable: boolean }`
- [x] `CostReport`: `{ type: "cost_report", inputTokens: number, outputTokens: number, model: string }`
- [x] `StatusChange`: `{ type: "status_change", fromStatus: string, toStatus: string, sessionId?: string }`

## T3. Design AgentRuntime interface

- [x] Define `AgentRuntime` interface with methods: `spawn(input: AgentInput): AsyncIterable<ProtocolEvent>`
- [x] Add `kill(sessionId: string): Promise<void>` for process termination
- [x] Add `getCapabilities(): AgentCapabilities` for feature negotiation
- [x] Define `AgentCapabilities`: streaming, toolUse, imageInput, codeExecution, mcpSupport, etc.

## T4. Create Zod validation schemas

- [x] Create `packages/daemon/src/protocol/schema.ts` with Zod schemas for all protocol types
- [x] Add runtime validation functions: `parseProtocolEvent(data: unknown): ProtocolEvent`
- [x] Add `validateAgentInput(data: unknown): AgentInput` for input validation
- [x] Export schemas for use in conformance tests

## T5. Add protocol version constant

- [x] Define `AGENT_PROTOCOL_VERSION = "1.0"` constant
- [x] Include version in protocol event metadata
- [x] Document versioning strategy in a comment: major = breaking, minor = additive

---

Total Estimate: 6 hours (1.5 days)
