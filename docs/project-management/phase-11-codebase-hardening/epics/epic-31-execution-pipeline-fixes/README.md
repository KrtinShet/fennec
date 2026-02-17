# E31 - Execution Pipeline Fixes

Fix all critical and high-severity issues in the task execution pipeline so that messages flow end-to-end: user message → queue → sandbox → daemon → agent → streaming → response.

## Priority

HIGH - Nothing works without this. Blocks all other fixes and Stage 2 dogfooding.

## Dependencies

- None (this is the foundation)

## Sprint Coverage

- Sprint 17

## Stories

| Story ID | Story                                                                                            | Sprint    | Planned Window  | Status      |
| -------- | ------------------------------------------------------------------------------------------------ | --------- | --------------- | ----------- |
| E31-S01  | [Fix Thread Lock Lifecycle](./stories/story-e31-s01-fix-thread-lock-lifecycle/README.md)         | Sprint 17 | Week 33 Day 1-2 | Not Started |
| E31-S02  | [Fix Sandbox Status Management](./stories/story-e31-s02-fix-sandbox-status-management/README.md) | Sprint 17 | Week 33 Day 1-2 | Not Started |
| E31-S03  | [Unify Processing Systems](./stories/story-e31-s03-unify-processing-systems/README.md)           | Sprint 17 | Week 33 Day 3-5 | Not Started |
| E31-S04  | [Fix Daemon Lifecycle](./stories/story-e31-s04-fix-daemon-lifecycle/README.md)                   | Sprint 17 | Week 33 Day 3-5 | Not Started |

## Progress Snapshot

- [ ] E31-S01 Fix Thread Lock Lifecycle
- [ ] E31-S02 Fix Sandbox Status Management
- [ ] E31-S03 Unify Processing Systems
- [ ] E31-S04 Fix Daemon Lifecycle

## Story Folder

- [Story Index](./stories/README.md)
