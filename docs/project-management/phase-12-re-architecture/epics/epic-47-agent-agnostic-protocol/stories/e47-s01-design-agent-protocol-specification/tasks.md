# E47-S01 Tasks

## T1: Define protocol input schema

- [ ] Create `packages/daemon/src/protocol/types.ts`
- [ ] Define `ProtocolInput` interface:
  ```ts
  interface ProtocolInput {
    protocolVersion: string; // e.g. "1.0"
    systemPrompt: string;
    messages: ProtocolMessage[];
    tools: ProtocolToolDefinition[];
    config: {
      model: string;
      maxTokens?: number;
      temperature?: number;
    };
    sessionId: string | null;
    workDir?: string;
    envVars?: Record<string, string>;
    capabilities?: string[]; // requested agent capabilities
  }
  ```
- [ ] Define `ProtocolMessage`: `{ role: 'user' | 'assistant', content: string | ProtocolContentBlock[] }`
- [ ] Define `ProtocolToolDefinition`: `{ name: string, description: string, inputSchema: Record<string, unknown> }`
- [ ] Write Zod schema for `ProtocolInput` in `packages/daemon/src/protocol/schema.ts`

## T2: Define protocol output event schema

- [ ] Define all output event types in `packages/daemon/src/protocol/types.ts`:
  ```ts
  type ProtocolEvent =
    | { type: "text_delta"; content: string; sessionId: string }
    | {
        type: "tool_use";
        id: string;
        name: string;
        arguments: Record<string, unknown>;
        sessionId: string;
      }
    | {
        type: "tool_result";
        toolUseId: string;
        content: string;
        isError: boolean;
      }
    | { type: "error"; code: string; message: string; retryable: boolean }
    | {
        type: "cost_report";
        inputTokens: number;
        outputTokens: number;
        model: string;
        costUsd?: number;
      }
    | {
        type: "status_change";
        fromStatus: AgentStatus;
        toStatus: AgentStatus;
        sessionId: string;
      }
    | { type: "turn_complete"; sessionId: string; finalMessage?: string };
  ```
- [ ] Define `AgentStatus` enum: `'idle' | 'booting' | 'working' | 'awaiting_input' | 'error'`
- [ ] Write Zod schema for each event type in `packages/daemon/src/protocol/schema.ts`
- [ ] Add discriminated union `ProtocolEventSchema = z.discriminatedUnion('type', [...])`

## T3: Define tool call normalization format

- [ ] Document that all harnesses must normalize tool calls to:
      `{ id: string, name: string, arguments: Record<string, unknown> }`
- [ ] Define `ProtocolToolCall` and `ProtocolToolResult` types
- [ ] Document that Claude's `input` field maps to `arguments`
- [ ] Document that Gemini's `functionCall.args` maps to `arguments`
- [ ] Create `packages/daemon/src/protocol/normalizers.ts` with helper functions for common normalizations

## T4: Define cost reporting schema

- [ ] Define `ProtocolCostReport`:
  ```ts
  interface ProtocolCostReport {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
    model: string;
    costUsd?: number; // optional: adapter can estimate if known
    pricingSource: "adapter" | "api_response";
  }
  ```
- [ ] Document that adapters that don't have per-turn cost data should emit `cost_report` at session end
- [ ] Define precision: cost in USD as float, token counts as integers

## T5: Define versioning strategy

- [ ] Define protocol version format: semver (`1.0.0`)
- [ ] Document version negotiation: daemon POSTs `x-agent-protocol-version` header to API
- [ ] Document backward compatibility policy: minor versions add fields (backward compatible), major versions require adapter update
- [ ] Define `PROTOCOL_VERSION = "1.0.0"` constant in `packages/daemon/src/protocol/types.ts`
- [ ] Add protocol version to `DaemonEventAPIBody` in `packages/daemon/src/shared.ts`

## T6: Write spec document

- [ ] Create `packages/daemon/AGENT-PROTOCOL.md`:
  - Protocol overview and goals
  - Input schema with examples
  - Output event types with examples for each
  - Tool call format with Claude and Gemini translation examples
  - Cost reporting
  - Versioning
  - How to implement a new adapter (5-step guide)
- [ ] Include worked example: Claude `stream-json` → protocol events (side by side)
- [ ] Include worked example: Gemini API response → protocol events
