# E40-S01 Acceptance Criteria

- [x] Architecture document exists at `docs/system-design/daemon-gateway-architecture.md` and covers topology, transport, failure modes
- [x] `ExecutionRequest` and `ExecutionResult` types are defined and exported from `packages/types`
- [x] `GatewayHealthResponse` and gateway error codes are defined in `packages/types/src/gateway.types.ts`
- [x] Sandbox environment contract is documented: what the sandbox provides, what it no longer includes
- [x] All four failure modes (sandbox crash, agent crash, gateway crash, partition) have documented recovery paths
- [x] The ADR identifies every `writeToUnixSocket` call site in `queue.ts` and `turn-processor.ts` that will be replaced by HTTP
- [x] Design has been reviewed and no blockers identified before E40-S02 starts

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
