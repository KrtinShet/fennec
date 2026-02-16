# E24: Context Compiler & Intelligence Loop

## Overview

Build the context compiler that assembles rich, dynamic system prompts from workspace skills, project context, thread state, and knowledge docs. Wire the compiled context through the daemon adapter pipeline and complete the task dependency cascade and sprint lifecycle automation.

## Priority

HIGH — Core intelligence loop; the context compiler replaces the brain agent as the primary mechanism for injecting workspace-specific intelligence into every agent invocation.

## Dependencies

- Phase 6-9 foundation (thread dispatch, daemon, sandbox, task/sprint schemas)
- E26 Skills & Knowledge schema must exist (or skills tables created inline here)

## Stories

| ID      | Story                                                                               | Estimate       | Status      |
| ------- | ----------------------------------------------------------------------------------- | -------------- | ----------- |
| E24-S01 | [Context Compiler Service](./stories/E24-S01-context-compiler/README.md)            | Week 1 Day 1-3 | Not Started |
| E24-S02 | [Dynamic System Prompt Pipeline](./stories/E24-S02-dynamic-system-prompt/README.md) | Week 1 Day 3-5 | Not Started |
| E24-S03 | [Task Dependency Cascade](./stories/E24-S03-task-dependency-cascade/README.md)      | Week 3 Day 1-3 | Not Started |
| E24-S04 | [Sprint Lifecycle Automation](./stories/E24-S04-sprint-lifecycle/README.md)         | Week 3 Day 3-5 | Not Started |

## Sprint Coverage

- SPR-12: E24-S01, E24-S02
- SPR-13: E24-S03, E24-S04

## Technical Notes

- The hardcoded 3-line system prompt in `packages/daemon/src/adapters/claude.ts` is replaced by a dynamic prompt assembled by the context compiler
- No separate brain agent AI call for mission decomposition; the primary agent handles all reasoning via skills that teach it when/how to use `fennec_create_task` MCP tool
- `compileContext()` runs server-side in `apps/api` before dispatching to the daemon, keeping the daemon stateless
- Token budget management ensures compiled prompts fit within model-specific context limits (truncation strategy: knowledge docs first, then thread history, then project context)
- All 5 adapters (Claude, Gemini, Codex, Amp, OpenCode) must accept and forward the dynamic system prompt
- Task dependency cascade reuses existing `task.dependsOn` column; no new schema needed
- Sprint lifecycle automation builds on existing sprint service (`apps/api/src/services/sprint.ts`)
