# E31-S04 - Fix Daemon Lifecycle

## Overview

- Epic: [E31 - Execution Pipeline Fixes](../../README.md)
- Sprint: Sprint 17
- Planned window: Week 33 Day 3-5
- Status: Not Started

## Goal

Fix daemon process management: teardown, shutdown, and socket handling issues that cause message loss and process leaks.

## Deliverables

- Daemon teardown doesn't send kill message to itself
- Graceful shutdown via process.exit instead of SIGKILL
- Unix socket handles multiple concurrent connections correctly
- Dedup key includes threadChatId to prevent false deduplication
- ClaudeAdapter temp files tracked per-invocation

## Dependencies

- None (can run parallel with E31-S03)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
