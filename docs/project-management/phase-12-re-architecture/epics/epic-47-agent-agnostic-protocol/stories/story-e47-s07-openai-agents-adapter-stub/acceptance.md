# E47-S07 Acceptance Criteria

- [ ] `OpenAIAgentsAdapter` implements `AgentRuntime` interface
- [ ] SSE event translation produces valid `ProtocolEvent` objects
- [ ] Adapter only activates when `FENNEC_OPENAI_AGENTS_ENABLED=true` is set
- [ ] `getCapabilities()` accurately reflects OpenAI Agents feature set
- [ ] Adapter is registered in `RuntimeRegistry` when enabled
- [ ] Unit tests cover SSE parsing, feature flag gating, and error handling
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass (adapter has no side effects when disabled)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
