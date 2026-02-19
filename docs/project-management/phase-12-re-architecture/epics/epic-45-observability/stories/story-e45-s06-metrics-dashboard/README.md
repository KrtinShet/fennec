# E45-S06 - Metrics Dashboard

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 3-4
- Status: Not Started

## Goal

Build Grafana dashboards that surface execution pipeline health, agent performance, and cost trends. Dashboards are provisioned as JSON files checked into the repository. Grafana and Tempo services are added to `docker-compose.yml` so any developer can bring up the full observability stack with `docker compose up`.

## Deliverables

- `docker-compose.yml` additions: Grafana (port 3300) + Tempo (ports 4317, 4318, 3200)
- `containers/grafana/provisioning/` — datasource and dashboard provisioning configs
- `containers/grafana/dashboards/execution-pipeline.json` — pipeline latency, throughput, error rate panels
- `containers/grafana/dashboards/cost-overview.json` — workspace cost breakdown, per-model spend
- `containers/grafana/dashboards/service-health.json` — API, queue worker, daemon gateway health

## Dependencies

- E45-S01 (OTel Setup) — Tempo datasource
- E45-S05 (Cost Attribution) — cost panels need cost data
- E45-S02 (Execution Trace Model) — pipeline panels need execution spans

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
