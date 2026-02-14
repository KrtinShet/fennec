# E13-S01: Agent Adapter Framework

## Description

Define the agent adapter interface and refactor the existing Claude adapter to implement it. Create an agent registry that maps agent type strings to adapter instances, and update the daemon to select the correct adapter based on the agent type in the incoming message.

## Sprint

SPR-06 (Week 11 Day 1-2)

## Dependencies

E02 (Daemon Package) -- existing Claude adapter to refactor.

## Deliverables

- `IAgentAdapter` interface in `packages/daemon/src/types.ts`
- Refactored Claude adapter implementing the interface
- Agent registry with type-to-adapter mapping
- Daemon updated to route to correct adapter

## Files Modified/Created

- `packages/daemon/src/types.ts` (add IAgentAdapter interface)
- `packages/daemon/src/claude.ts` (refactor to implement IAgentAdapter)
- `packages/daemon/src/registry.ts` (agent registry)
- `packages/daemon/src/index.ts` (use registry for adapter selection)
