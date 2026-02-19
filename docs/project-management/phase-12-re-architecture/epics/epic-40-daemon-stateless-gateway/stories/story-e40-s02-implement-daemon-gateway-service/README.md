# E40-S02 - Implement Daemon Gateway Service

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 41 Day 2-4
- Status: Not Started

## Goal

Build the daemon gateway as a standalone Hono service (`apps/gateway/`) that receives execution requests from the API server, spawns Claude CLI agent processes, streams results back via HTTP callbacks, and exposes a health endpoint.

## Deliverables

- New `apps/gateway/` package with its own entry point, Dockerfile, and build config
- HTTP endpoint `POST /execute` — accepts `ExecutionRequest`, spawns agent process, streams results back to API callback URL
- HTTP endpoint `GET /health` — returns active session count and capacity
- Result delivery: HTTP POST to `api-server`'s `/api/daemon-event` with `ExecutionResult` events
- Unit tests for request handler and process spawner

## Dependencies

- E40-S01 — architecture ADR and type definitions in `packages/types/src/gateway.types.ts`
- E40-S04 — process lifecycle manager (can scaffold gateway before S04 but full spawn logic lands in S04)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
