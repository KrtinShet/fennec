# E47-S03 - Runtime Registry

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Create a dynamic registry that allows multiple `AgentRuntime` implementations to be registered and selected per workspace or per task. The registry replaces the current hardcoded adapter selection in the daemon.

## Deliverables

- `RuntimeRegistry` class in `packages/daemon/src/registry.ts` (refactor existing)
- Registration API: `registry.register(agentType, adapterFactory)`
- Selection API: `registry.resolve(agentType)` returning the correct `AgentRuntime`
- Workspace-level agent configuration: which runtimes are available per workspace
- Default fallback: Claude CLI if no specific runtime is configured

## Dependencies

- E47-S01 (Agent Protocol Types) — needs `AgentRuntime` interface
- E47-S02 (Claude CLI Adapter) — at least one runtime must exist to test registry

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot

- Commit: `8b64f1a` feat(daemon): implement E47-S03 runtime registry with workspace-scoped resolution
- 49 daemon tests pass (19 new registry tests)
- `pnpm typecheck` clean
- RuntimeRegistry with factory registration, workspace-scoped resolution, fallback, health checks
- StubAgentRuntime for gemini, codex, amp, opencode
- Legacy AgentRegistry preserved for backward compat
