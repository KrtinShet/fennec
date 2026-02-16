# E28-S04: Webhook Flow Bridge

## Overview

- Epic: [E28 - Flow Engine & External Integrations](../../README.md)
- Sprint: SPR-16
- Planned window: Week 9 Day 1-2
- Status: Not Started

## Goal

Bridge GitHub webhook events to the flow engine so PR opens, pushes, and other events can auto-trigger flows (e.g., auto-run code review flow on PR open).

## Deliverables

- Event-to-flow matching logic
- GitHub webhook → flow trigger bridge
- Flow trigger UI for selecting events
- Seed default flow templates (code review, CI monitor)

## Dependencies

- E28-S02 — flow engine must support all node types
- Existing GitHub webhook handler

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
