# E03-S02 — Validation Runner

## Overview

- Epic: [E03 — Milestone Validation](../../README.md)
- Sprint: SPR-02
- Status: Planned

## Goal

Run cross-task validation at milestone boundaries: merge all worktrees from the milestone, run build + tests, check for integration issues.

## Deliverables

- ValidationRunner service that executes at milestone boundaries
- Worktree merge strategy (combine changes from parallel tasks)
- Build/test execution on merged result
- Validation result reporting

## Dependencies

- [E03-S01](../story-e03-s01-milestone-schema/README.md) — Milestone lifecycle triggers validation

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
