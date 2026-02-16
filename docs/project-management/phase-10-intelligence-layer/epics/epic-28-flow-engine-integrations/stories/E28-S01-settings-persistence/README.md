# E28-S01: Settings Backend Persistence

## Overview

- Epic: [E28 - Flow Engine & External Integrations](../../README.md)
- Sprint: SPR-12
- Planned window: Week 2 Day 3-5
- Status: Not Started

## Goal

Persist workspace and project settings to the backend instead of localStorage, so agent configuration, budgets, and preferences are shared across devices and consumed by the API during task dispatch.

## Deliverables

- `workspace_settings` database table
- Settings CRUD API routes
- Settings service with defaults and validation
- Frontend migration from localStorage to API-backed settings
- In-memory settings cache for performance

## Dependencies

- None

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
