# E40-S03 - Refactor Sandbox to Pure Execution Environment

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 41 Day 3-5
- Status: Not Started

## Goal

Remove all daemon code and process management from the sandbox image and provider implementations. Sandboxes become dumb execution environments: a filesystem, a shell, git, and language runtimes. Agent processes run on the gateway host, not inside the sandbox.

## Deliverables

- Docker base image (`containers/base/`) stripped of daemon `.mjs` and IPC socket setup
- `@fennec/sandbox` provider interface updated — no more `setupDaemon()` or daemon-specific env vars
- E2B template updated to remove daemon installation step
- Mock provider updated to match new interface
- All sandbox setup scripts simplified

## Dependencies

- E40-S01 — sandbox environment contract defined
- E40-S02 — gateway service exists so we know what connection mode replaces the daemon socket

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
