# E13-S03: Codex, Amp & OpenCode Adapters

## Description

Create agent adapters for Codex (OpenAI), Amp, and OpenCode CLIs. Each adapter implements the `IAgentAdapter` interface with agent-specific command building, output parsing, and credential setup. The Amp adapter handles the special case of filtering echoed user messages.

## Sprint

SPR-06 (Week 11 Day 3-4)

## Dependencies

E13-S01 (adapter framework must exist).

## Deliverables

- `packages/daemon/src/codex.ts` -- Codex CLI adapter
- `packages/daemon/src/amp.ts` -- Amp CLI adapter
- `packages/daemon/src/opencode.ts` -- OpenCode CLI adapter
- Credential/config setup for each agent in sandbox setup

## Files Modified/Created

- `packages/daemon/src/codex.ts`
- `packages/daemon/src/amp.ts`
- `packages/daemon/src/opencode.ts`
- `packages/daemon/src/registry.ts` (register all three)
- `packages/sandbox/src/setup.ts` (credential file writing)
