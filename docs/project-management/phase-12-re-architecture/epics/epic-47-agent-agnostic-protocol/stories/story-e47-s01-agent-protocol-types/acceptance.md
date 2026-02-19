# E47-S01 Acceptance Criteria

- [ ] `packages/types/src/agent-protocol.ts` exists with all protocol types exported
- [ ] `AgentInput`, `ProtocolEvent` (all 6 event types), `AgentRuntime`, `AgentCapabilities` are defined
- [ ] Zod schemas in `packages/daemon/src/protocol/schema.ts` validate all protocol types
- [ ] Protocol version constant is defined and included in event metadata
- [ ] Types are re-exported from `packages/types/src/index.ts`
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
