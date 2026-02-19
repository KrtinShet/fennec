# E41-S04 - Inter-Service Communication

## Overview

- Epic: [E41 - Domain Service Split](../../README.md)
- Sprint: Sprint 22
- Planned window: Week 43 Day 2-4
- Status: In Progress

## Goal

Harden the inter-service communication layer: implement robust pg LISTEN/NOTIFY with reconnection handling, add request trace ID propagation across service boundaries, and document the cross-service error handling contract.

## Deliverables

- `packages/realtime/` pg NOTIFY client with reconnection and missed-notification recovery
- Trace ID propagation via HTTP headers and pg notification payloads
- Cross-service error handling contract (error types, retry strategy)
- Service registry config (env vars + DNS) for all three environments (dev/staging/prod)

## Dependencies

- E39 — pg LISTEN/NOTIFY base infrastructure
- E41-S02 — execution engine extracted (so communication paths are real)
- E41-S03 — worker extracted (so all three processes exist)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
