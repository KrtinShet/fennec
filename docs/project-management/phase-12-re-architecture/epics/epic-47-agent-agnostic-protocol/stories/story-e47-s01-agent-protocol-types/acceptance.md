# E47-S01 Acceptance Criteria

- [x] `packages/types/src/agent-protocol.ts` exists with all protocol types exported
- [x] `AgentInput`, `ProtocolEvent` (all 6 event types), `AgentRuntime`, `AgentCapabilities` are defined
- [x] Zod schemas in `packages/daemon/src/protocol/schema.ts` validate all protocol types
- [x] Protocol version constant is defined and included in event metadata
- [x] Types are re-exported from `packages/types/src/index.ts`
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass (pre-existing middleware failures unrelated)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
