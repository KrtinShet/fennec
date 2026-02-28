# E03 — Milestone Validation

Cross-task regression detection at milestone boundaries. When all tasks in a milestone complete, run a validation phase that checks the integrated result — not just individual task outputs.

## Priority

HIGH — Per-task verification catches individual failures but misses integration issues. Milestone validation catches the "everything builds but nothing works together" class of bugs.

## Dependencies

- E02-S01 (Mission Engine) — Milestones are a mission concept

## Sprint Coverage

- Sprint 2 (E03-S01, E03-S02)
- Sprint 3 (E03-S03)

## Stories

| Story ID | Story | Sprint | Status |
|----------|-------|--------|--------|
| E03-S01 | [Milestone Schema & Lifecycle](./stories/story-e03-s01-milestone-schema/README.md) | SPR-02 | Planned |
| E03-S02 | [Validation Runner](./stories/story-e03-s02-validation-runner/README.md) | SPR-02 | Planned |
| E03-S03 | [Regression Detection](./stories/story-e03-s03-regression-detection/README.md) | SPR-03 | Planned |

## Progress Snapshot

- [ ] E03-S01 Milestone Schema & Lifecycle
- [ ] E03-S02 Validation Runner
- [ ] E03-S03 Regression Detection

## Story Folder

- [Story Index](./stories/README.md)
