# E25-S02: fennec launch Command

## Overview

- Epic: [E25 - CLI Harness Launcher](../../README.md)
- Sprint: SPR-13
- Planned window: Week 4 Day 1-4
- Status: Not Started

## Goal

Build the `fennec launch <harness>` command that spawns an interactive AI coding session pre-loaded with Fennec workspace context, with automatic post-session transcript sync.

## Deliverables

- `fennec launch <harness>` command with TTY passthrough
- Fennec context injection (workspace, project, thread info)
- Post-session automatic transcript sync
- Session manifest management (reuse from existing session sync infrastructure)

## Dependencies

- [E25-S01](../E25-S01-harness-detection/README.md) — harness detection must work

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
