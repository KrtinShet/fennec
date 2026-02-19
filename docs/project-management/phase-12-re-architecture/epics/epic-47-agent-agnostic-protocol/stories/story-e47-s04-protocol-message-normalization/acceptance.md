# E47-S04 Acceptance Criteria

- [ ] Normalization functions exist for Claude, OpenAI, and Gemini formats
- [ ] `daemon-event.ts` parses `ProtocolEvent` — no Claude-specific type checks remain
- [ ] `daemon-event.utils.ts` extracts content from protocol events, not Claude format
- [ ] WebSocket broadcasts emit protocol-format messages
- [ ] Existing thread message display is unaffected (backward compatible)
- [ ] Integration tests cover the full event flow
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
