# E47-S04 Acceptance Criteria

- [x] Normalization functions exist for Claude, OpenAI, and Gemini formats
- [x] `daemon-event.ts` parses `ProtocolEvent` — no Claude-specific type checks remain
- [x] `daemon-event.utils.ts` extracts content from protocol events, not Claude format
- [x] WebSocket broadcasts emit protocol-format messages
- [x] Existing thread message display is unaffected (backward compatible)
- [x] Integration tests cover the full event flow
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
