# E44-S07 - Auth Audit Logging

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 3-4
- Status: Not Started

## Goal

Log all auth events — token issuance, revocation, usage, and denied access — to the observability pipeline (E45). Every auth decision produces a structured log entry with actor, action, resource, and outcome. This provides a complete audit trail for security review and compliance.

## Tasks

- [ ] Define auth event schema: `{ eventType, actorId, tokenType, workspaceId, resource, outcome, timestamp, ip, userAgent }`
- [ ] Instrument token issuance to emit `token.issued` events
- [ ] Instrument token revocation to emit `token.revoked` events
- [ ] Instrument middleware auth checks to emit `auth.allowed` and `auth.denied` events
- [ ] Route auth events to the observability pipeline (E45 OpenTelemetry logs or structured JSON logs)
- [ ] Add `GET /api/admin/audit-log` endpoint for querying auth events with filtering by actor, type, time range
- [ ] Implement log retention policy: 90-day default, configurable per workspace

## Acceptance Criteria

- All token lifecycle events (issue, revoke, rotate, expire) produce structured log entries
- All auth decisions (allow, deny) produce log entries with request context
- Auth events are queryable via admin API with filters for actor, event type, workspace, and time range
- Log entries include IP address and user agent for forensic analysis
- Audit log integrates with E45 observability pipeline for unified tracing
