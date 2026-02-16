# Sprint 12 - Intelligence Foundation

| Field        | Value                                                           |
| ------------ | --------------------------------------------------------------- |
| **Status**   | Not Started                                                     |
| **Duration** | Weeks 1-2                                                       |
| **Phase**    | [Phase 10 - Intelligence Layer & Grand Launch](../../README.md) |

## Sprint Goal

Build the context compiler that assembles rich system prompts from workspace skills, project context, and thread state. Establish the dynamic system prompt pipeline through the daemon protocol so every agent invocation gets workspace-aware context. Set up harness detection infrastructure and persist workspace settings to the backend.

## Committed Stories

| Story   | Name                                                                                                                        | Epic | Schedule        | Status      |
| ------- | --------------------------------------------------------------------------------------------------------------------------- | ---- | --------------- | ----------- |
| E24-S01 | [Context Compiler Service](../../epics/epic-24-thread-intelligence/stories/E24-S01-context-compiler/README.md)              | E24  | Week 1, Day 1-3 | Not Started |
| E24-S02 | [Dynamic System Prompt Pipeline](../../epics/epic-24-thread-intelligence/stories/E24-S02-dynamic-system-prompt/README.md)   | E24  | Week 1, Day 3-5 | Not Started |
| E25-S01 | [Harness Detection & Registry](../../epics/epic-25-cli-harness-launcher/stories/E25-S01-harness-detection/README.md)        | E25  | Week 2, Day 1-3 | Not Started |
| E28-S01 | [Settings Backend Persistence](../../epics/epic-28-flow-engine-integrations/stories/E28-S01-settings-persistence/README.md) | E28  | Week 2, Day 3-5 | Not Started |

## Dependencies

- Existing thread dispatch pipeline (Phase 6-9 foundation)
- Daemon message delivery infrastructure
- Sandbox execution pipeline

## Exit Criteria

- [ ] `compileContext()` assembles system prompts from workspace skills, project context, and thread state
- [ ] Token budget management truncates context to fit within configurable limits
- [ ] All 5 daemon adapters (Claude, Gemini, Codex, Amp, OpenCode) accept and forward dynamic system prompts
- [ ] Hardcoded 3-line system prompt in Claude adapter is replaced with dynamic prompt
- [ ] TurnProcessor and QueueProcessor call context compiler before dispatching to daemon
- [ ] Harness detection utility identifies installed CLI tools (Claude, Codex, etc.)
- [ ] Workspace settings persist to the database via API
- [ ] All new services have integration tests

## Risks & Mitigations

| Risk                                           | Impact | Mitigation                                                                            |
| ---------------------------------------------- | ------ | ------------------------------------------------------------------------------------- |
| Context compiler adding latency to dispatch    | Low    | Skills and project context are lightweight DB queries; cache frequently accessed data |
| System prompt exceeding token limits           | Medium | Token budget manager truncates gracefully; configurable per-workspace limit           |
| Adapter differences in system prompt injection | Low    | Each adapter already has a prompt mechanism; just make it dynamic                     |
