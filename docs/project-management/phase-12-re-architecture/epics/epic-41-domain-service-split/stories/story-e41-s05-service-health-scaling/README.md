# E41-S05 - Service Health & Scaling

## Overview

- Epic: [E41 - Domain Service Split](../../README.md)
- Sprint: Sprint 22
- Planned window: Week 43 Day 4-5
- Status: Not Started

## Goal

Each process has independent health checks, graceful shutdown, and scaling configuration. Docker Compose is updated to run all three processes locally. Kubernetes manifests enable independent HPA scaling in production.

## Deliverables

- `/health` and `/ready` endpoints on all three processes (api-server, execution-engine, worker)
- Graceful shutdown handler in each process (drain in-flight work before exit)
- Updated `docker-compose.yml` with api-server, execution-engine, worker, gateway services
- Kubernetes manifests in `infra/k8s/` for independent process deployment and HPA
- Load test results documenting baseline RPS and memory profile for each process

## Dependencies

- E41-S02, E41-S03, E41-S04 — all three processes must exist and communicate correctly

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
