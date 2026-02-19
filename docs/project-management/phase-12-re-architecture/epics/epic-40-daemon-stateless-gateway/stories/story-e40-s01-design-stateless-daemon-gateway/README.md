# E40-S01 - Design Stateless Daemon Gateway Architecture

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 41 Day 1-2
- Status: Done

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

## Verification Snapshot (2026-02-19)

- Implemented in: `docs/system-design/daemon-gateway-architecture.md`, `packages/types/src/gateway.types.ts`, `docs/system-design/sandbox-contract.md`
- All 3 writeToUnixSocket call sites (queue.ts:717, queue.ts:757, turn-processor.ts:336) identified and documented
- Types: ExecutionRequest, ExecutionEvent (5 variants), GatewayHealthResponse, GatewayErrorCode
- Typecheck: @fennec/types clean; pre-existing billing errors in @fennec/api unrelated
- Acceptance: all 7 criteria verified
