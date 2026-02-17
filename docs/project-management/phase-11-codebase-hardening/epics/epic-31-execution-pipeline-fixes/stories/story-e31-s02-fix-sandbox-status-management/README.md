# E31-S02 - Fix Sandbox Status Management

## Overview

- Epic: [E31 - Execution Pipeline Fixes](../../README.md)
- Sprint: Sprint 17
- Planned window: Week 33 Day 1-2
- Status: Not Started

## Goal

Fix sandbox status transitions so sandboxes persist across turns and daemon communication uses the correct protocol.

## Deliverables

- Sandbox not marked "stopped" on successful task completion
- Daemon health check uses Unix socket instead of HTTP
- sendMessageToDaemon uses Unix socket protocol
- Daemon install/start wired into sandbox provisioning

## Dependencies

- None

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
