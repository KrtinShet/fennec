# E42-S03 - Codebase Snippet Injector

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Planned

## Goal

Build a codebase snippet injector that searches project files, performs symbol lookup, and injects relevant code snippets and diffs into agent context — all within configurable token limits. The agent should receive exactly the code context it needs for the current task.

## Deliverables

- File search integration that finds relevant files based on task description and file patterns
- Symbol lookup for function/class definitions referenced in thread or task
- Git diff injection for recently changed files relevant to the task
- Token-aware truncation that preserves complete code blocks
- Fragment output conforming to `ContextFragment` type with `source: 'codebase'`

## Dependencies

- E42-S01 (Context Schema & Types) — needs `ContextFragment` type
- E40 (Daemon as Stateless Gateway) — codebase access must work through sandbox

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
