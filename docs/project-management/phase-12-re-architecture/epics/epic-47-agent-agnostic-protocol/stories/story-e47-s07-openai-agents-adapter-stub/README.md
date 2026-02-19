# E47-S07 - OpenAI Agents Adapter (Stub)

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Scaffold an OpenAI Agents adapter implementing the `AgentRuntime` interface behind a feature flag. This validates the protocol abstraction works for a non-Claude agent without requiring a full production implementation. Defer full implementation to a future phase.

## Deliverables

- `OpenAIAgentsAdapter` class implementing `AgentRuntime` in `packages/daemon/src/adapters/openai-protocol.ts`
- Translation layer: OpenAI Responses API SSE → `ProtocolEvent`
- Feature flag: `FENNEC_OPENAI_AGENTS_ENABLED=true` to activate
- Registered in `RuntimeRegistry` when feature flag is set
- Basic capability declaration for OpenAI Agents

## Dependencies

- E47-S01 (Agent Protocol Types) — needs `AgentRuntime` interface
- E47-S03 (Runtime Registry) — needs to register the adapter
- E47-S04 (Protocol Message Normalization) — needs normalization patterns

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
