# E41-S01 - Design Service Boundary Architecture

## Overview

- Epic: [E41 - Domain Service Split](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 42 Day 1-2
- Status: Done

## Goal

Produce a complete architecture document mapping each current service file to its destination process, designing the DB connection strategy, inter-service communication pattern, and deployment configuration for three independent processes.

## Deliverables

- Service boundary mapping document (which file goes to which process)
- DB connection pool strategy per process
- IPC design: pg LISTEN/NOTIFY channel naming convention
- Deployment config: Docker Compose + K8s manifests overview
- Updated type definitions for cross-process boundaries

## Dependencies

- E39 (pg LISTEN/NOTIFY) — IPC backbone must exist before designing service split
- E40 (Daemon Gateway) — understand execution engine's gateway coordination role
- E38-S02 — execution model separation (tasks vs turns) must be clean before splitting

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `docs/system-design/service-boundary-map.md`, `docs/system-design/domain-service-split-adr.md`, `.env.example`
- 50+ service files mapped to 3 processes (API Server, Execution Engine, Worker)
- DB pool sizes: API=10, Execution=5, Worker=3 → total=20 (well under max_connections=100)
- 5 pg NOTIFY channels defined with full payload schemas
- FENNEC_DEPLOYMENT_MODE monolith compatibility mode for incremental migration
- Acceptance: all 8 criteria verified
