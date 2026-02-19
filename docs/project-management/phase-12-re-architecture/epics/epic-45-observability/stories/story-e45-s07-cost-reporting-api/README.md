# E45-S07 - Cost Reporting API

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 4-5
- Status: Not Started

## Goal

Expose cost and usage data via REST API endpoints and alert rules. Workspace owners can query their token spend, set budget limits, and receive alerts when usage spikes. Alert rules are defined as code and fire to Slack or email via Grafana's alerting engine.

## Deliverables

- `GET /api/workspaces/:id/usage` — token usage and USD cost summary (by day, project, model)
- `GET /api/workspaces/:id/usage/breakdown` — per-thread cost breakdown with top consumers
- `POST /api/workspaces/:id/budget` — set monthly budget limit with alert threshold
- Grafana alert rules in `containers/grafana/alerting/` — latency P95, failure rate, cost spike
- Alert notification channels: Slack webhook + email via Grafana contact points

## Dependencies

- E45-S05 (Cost Attribution) — cost records must exist before API can query them
- E45-S06 (Metrics Dashboard) — alert rules build on dashboard queries

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
