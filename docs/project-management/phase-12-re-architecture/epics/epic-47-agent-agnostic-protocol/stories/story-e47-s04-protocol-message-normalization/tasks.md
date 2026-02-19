# E47-S04 Task Breakdown

## T1. Implement normalization functions

- [x] Create `packages/daemon/src/protocol/normalize.ts` with format-specific normalizers
- [x] `normalizeClaudeOutput(line: string): ProtocolEvent | null` — translate Claude stream-json
- [x] `normalizeOpenAISSE(line: string): ProtocolEvent | null` — translate OpenAI Server-Sent Events
- [x] `normalizeGeminiStream(line: string): ProtocolEvent | null` — translate Gemini streaming format
- [x] Each normalizer validates output against Zod schemas from E47-S01

## T2. Refactor daemon-event service

- [x] Update `apps/api/src/services/daemon-event.ts` to accept `ProtocolEvent` instead of Claude-specific message types
- [x] Replace Claude-specific type checks (`msg.type === "assistant"`) with protocol event type checks (`event.type === "text_delta"`)
- [x] Update `DaemonEventAPIBody` type to carry protocol events

## T3. Refactor daemon-event utilities

- [x] Update `apps/api/src/services/daemon-event.utils.ts` to extract content from protocol events
- [x] Replace `extractClaudeContent()` with `extractProtocolContent(event: ProtocolEvent): string`
- [x] Replace `extractToolCalls()` with protocol-aware tool call extraction
- [x] Update cost extraction to use `CostReport` protocol event

## T4. Update WebSocket broadcasts

- [x] Ensure WebSocket broadcast messages use protocol event format
- [x] Frontend receives `ProtocolEvent` objects (not Claude-specific format)
- [x] Update any frontend type definitions that assume Claude message shape

## T5. Write integration tests

- [x] Test end-to-end: Claude output → normalization → daemon-event → WebSocket → frontend
- [x] Test normalization of malformed input (graceful degradation)
- [x] Test that existing thread messages still display correctly after format change

---

Total Estimate: 10 hours (2.5 days)
