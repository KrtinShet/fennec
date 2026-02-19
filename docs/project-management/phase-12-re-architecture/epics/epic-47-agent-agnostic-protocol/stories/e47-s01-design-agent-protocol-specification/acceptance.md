# E47-S01 Acceptance Criteria

## Deliverable Requirements

### 1. Protocol Types File Created

- **Criterion**: `packages/daemon/src/protocol/types.ts` exists with all event types defined
- **Verification**:
  - `import type { ProtocolInput, ProtocolEvent } from './protocol/types'` compiles
  - All 7 event types defined: `text_delta`, `tool_use`, `tool_result`, `error`, `cost_report`, `status_change`, `turn_complete`

### 2. Zod Schemas for Validation

- **Criterion**: `packages/daemon/src/protocol/schema.ts` exports Zod schemas for input and all event types
- **Verification**:
  - `ProtocolInputSchema.parse(...)` correctly validates a protocol input object
  - `ProtocolEventSchema.parse(...)` correctly validates each event type
  - Invalid events fail validation with descriptive errors

### 3. AGENT-PROTOCOL.md Written

- **Criterion**: Spec document exists with input schema, event types, tool format, cost reporting, versioning
- **Verification**:
  - `packages/daemon/AGENT-PROTOCOL.md` exists
  - Includes worked examples for Claude and Gemini translation
  - New adapter guide (5 steps) is present
  - Document is self-sufficient — implementor needs no other source

### 4. Tool Call Normalization Defined

- **Criterion**: `ProtocolToolCall` and `ProtocolToolResult` types defined with normalization helpers
- **Verification**:
  - `normalizers.ts` exports helper for Claude `input` → `arguments` mapping
  - Types cover `id`, `name`, `arguments` fields

### 5. Versioning Constant Defined

- **Criterion**: `PROTOCOL_VERSION` constant defined and added to `DaemonEventAPIBody`
- **Verification**:
  - `packages/daemon/src/protocol/types.ts` exports `PROTOCOL_VERSION = "1.0.0"`
  - `DaemonEventAPIBody` in `shared.ts` includes `protocolVersion: string` field

## Quality Gates

### 6. TypeScript Strict

- **Criterion**: All protocol files pass `pnpm typecheck`
- **Verification**: Zero TypeScript errors in `packages/daemon/src/protocol/`

### 7. Spec is Implementation-Ready

- **Criterion**: A developer can implement a new adapter from the spec alone
- **Verification**: The 5-step adapter guide in AGENT-PROTOCOL.md is actionable without clarification

## Testing Checklist

- [ ] `packages/daemon/src/protocol/types.ts` created with all types
- [ ] `packages/daemon/src/protocol/schema.ts` created with Zod schemas
- [ ] All 7 event types defined and validated by Zod schemas
- [ ] `ProtocolToolCall` and `ProtocolToolResult` defined
- [ ] `PROTOCOL_VERSION` constant defined
- [ ] `packages/daemon/AGENT-PROTOCOL.md` written with examples
- [ ] `pnpm typecheck` passes for daemon package
