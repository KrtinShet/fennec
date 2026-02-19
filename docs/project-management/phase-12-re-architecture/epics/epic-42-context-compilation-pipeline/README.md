# E42 - Context Compilation Pipeline

Build a standalone context compilation pipeline that deterministically assembles agent context from thread history, task details, codebase snippets, and workspace settings — with token budgeting, truncation strategies, and caching.

## Priority

HIGH — Context quality is the single most important determinant of agent output quality. Every agent turn runs through this code. Without structured compilation, agents receive inconsistent or bloated context that wastes tokens and degrades output.

## Dependencies

- E40 (Daemon as Stateless Gateway) — daemon must be stateless so context is assembled externally
- E41 (Domain Service Split) — domain services define the context sources (threads, tasks, workspaces)

## Sprint Coverage

- SPR-22

## Stories

| Story ID | Story                                                                                        | Sprint | Status  |
| -------- | -------------------------------------------------------------------------------------------- | ------ | ------- |
| E42-S01  | [Context Schema & Types](./stories/story-e42-s01-context-schema-types/README.md)             | SPR-22 | Planned |
| E42-S02  | [Thread History Compiler](./stories/story-e42-s02-thread-history-compiler/README.md)         | SPR-22 | Planned |
| E42-S03  | [Codebase Snippet Injector](./stories/story-e42-s03-codebase-snippet-injector/README.md)     | SPR-22 | Planned |
| E42-S04  | [Workspace Settings Injector](./stories/story-e42-s04-workspace-settings-injector/README.md) | SPR-22 | Planned |
| E42-S05  | [Token Budget Enforcer](./stories/story-e42-s05-token-budget-enforcer/README.md)             | SPR-22 | Planned |
| E42-S06  | [Context Cache Layer](./stories/story-e42-s06-context-cache-layer/README.md)                 | SPR-22 | Planned |
| E42-S07  | [Pipeline Orchestrator](./stories/story-e42-s07-pipeline-orchestrator/README.md)             | SPR-22 | Planned |

## Progress Snapshot

- [ ] E42-S01 Context Schema & Types
- [ ] E42-S02 Thread History Compiler
- [ ] E42-S03 Codebase Snippet Injector
- [ ] E42-S04 Workspace Settings Injector
- [ ] E42-S05 Token Budget Enforcer
- [ ] E42-S06 Context Cache Layer
- [ ] E42-S07 Pipeline Orchestrator

## Problem Statement

`context-compiler.ts` currently does everything in one sequential function (`compileContext`):

- Queries DB for persona, skills, knowledge docs, project, thread data
- Applies hard-coded percentage budgets (15% persona, 50% skills, 20% knowledge, etc.)
- Truncates naively (string slice at character boundary)
- Emits a single `systemPrompt` string

Critical problems:

1. **No relevance ranking** — all fragments are treated equally regardless of task context
2. **Crude token estimation** — `text.length / 4` is inaccurate; leads to budget overruns or wasted space
3. **No compression** — old messages are dropped entirely rather than summarized
4. **No caching** — identical context is recompiled from scratch on every turn
5. **Untestable** — monolithic function is hard to unit-test; quality regression is invisible

## Solution

Source-based pipeline with typed context packets and deterministic assembly:

```
ContextRequest (thread + task + workspace IDs)
     ↓
[Schema Validation]     → validate request, resolve IDs
     ↓
[Source Compilation]    → parallel source extraction:
  ├── Thread History    → ranked messages with recency/relevance scoring
  ├── Codebase Snippets → file search, symbol lookup, diff injection
  └── Workspace Config  → agent instructions, tool allowlists, settings
     ↓
[Token Budgeting]       → priority-based truncation within hard cap
     ↓
[Cache Check/Store]     → Redis-backed cache keyed on content hash
     ↓
[Pipeline Output]       → final ContextPacket with telemetry metadata
```

## Story Folder

- [Story Index](./stories/README.md)
