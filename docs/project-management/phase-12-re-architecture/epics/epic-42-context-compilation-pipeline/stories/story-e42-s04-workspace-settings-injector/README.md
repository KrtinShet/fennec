# E42-S04 - Workspace Settings Injector

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Build a workspace settings injector that injects workspace-level configuration, agent instructions, and tool allowlists into the context pipeline. This ensures agents operate within workspace-defined boundaries and follow workspace-specific conventions.

## Deliverables

- Workspace config resolver that loads settings for the active workspace
- Agent instruction injection (custom system prompts, persona, coding standards)
- Tool allowlist injection (which tools the agent can use in this workspace)
- Project-level overrides that narrow workspace defaults for specific projects
- Fragment output conforming to `ContextFragment` type with `source: 'workspace_settings'`

## Dependencies

- E42-S01 (Context Schema & Types) — needs `ContextFragment` type
- E41 (Domain Service Split) — workspace settings come from the workspace domain service

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/api/src/services/context-pipeline/workspace-settings-injector.ts`
- Tests: `apps/api/src/__tests__/context-pipeline/workspace-settings-injector.test.ts` — 16 tests passing
- Commit: `c9e490d` (feat(context-pipeline): add workspace settings injector)
- Acceptance: all criteria verified
