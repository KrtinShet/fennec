# E40-S01 - Design Stateless Daemon Gateway Architecture

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 41 Day 1-2
- Status: Not Started

## Goal

Produce a complete architecture document for the daemon gateway: how execution requests flow from the API server to the gateway, how agent processes are managed externally (not inside the sandbox), how results stream back, and what the sandbox environment contract looks like.

## Deliverables

- Architecture decision record (ADR) for daemon gateway pattern
- API contract: execution request schema, result callback schema, gateway HTTP/WebSocket interface
- Deployment topology diagram (3 processes: api-server, daemon-gateway, sandbox)
- Failure mode analysis (sandbox crash, agent crash, gateway crash, network partition)
- Interface definitions in `packages/types/src/gateway.types.ts`

## Dependencies

- E39 (pg LISTEN/NOTIFY) — understand event channels available to trigger gateway
- E38-S02 — understand clean task/turn execution contract before designing gateway request schema

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
