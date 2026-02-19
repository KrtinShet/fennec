# E47-S03 - Runtime Registry

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-22
- Status: Planned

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
