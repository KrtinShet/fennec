# E47-S04 Task Breakdown

## T1. Implement normalization functions

- [ ] Create `packages/daemon/src/protocol/normalize.ts` with format-specific normalizers
- [ ] `normalizeClaudeOutput(line: string): ProtocolEvent | null` — translate Claude stream-json
- [ ] `normalizeOpenAISSE(line: string): ProtocolEvent | null` — translate OpenAI Server-Sent Events
- [ ] `normalizeGeminiStream(line: string): ProtocolEvent | null` — translate Gemini streaming format
- [ ] Each normalizer validates output against Zod schemas from E47-S01

## T2. Refactor daemon-event service

- [ ] Update `apps/api/src/services/daemon-event.ts` to accept `ProtocolEvent` instead of Claude-specific message types
- [ ] Replace Claude-specific type checks (`msg.type === "assistant"`) with protocol event type checks (`event.type === "text_delta"`)
- [ ] Update `DaemonEventAPIBody` type to carry protocol events

## T3. Refactor daemon-event utilities

- [ ] Update `apps/api/src/services/daemon-event.utils.ts` to extract content from protocol events
- [ ] Replace `extractClaudeContent()` with `extractProtocolContent(event: ProtocolEvent): string`
- [ ] Replace `extractToolCalls()` with protocol-aware tool call extraction
- [ ] Update cost extraction to use `CostReport` protocol event

## T4. Update WebSocket broadcasts

- [ ] Ensure WebSocket broadcast messages use protocol event format
- [ ] Frontend receives `ProtocolEvent` objects (not Claude-specific format)
- [ ] Update any frontend type definitions that assume Claude message shape

## T5. Write integration tests

- [ ] Test end-to-end: Claude output → normalization → daemon-event → WebSocket → frontend
- [ ] Test normalization of malformed input (graceful degradation)
- [ ] Test that existing thread messages still display correctly after format change

---

Total Estimate: 10 hours (2.5 days)
