# E44-S05 - Daemon Token Upgrade

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 1-2
- Status: Not Started

## Goal

Replace the static `X-Daemon-Token` header with rotating short-lived tokens. When a sandbox provisions a daemon, the API issues a scoped daemon token (5-minute TTL) tied to the specific execution context. The daemon uses this token for all API calls and receives a refreshed token in each response.

## Tasks

- [ ] Issue daemon token at sandbox provisioning time with `daemon` type, execution context scope, and 5-min TTL
- [ ] Pass daemon token to sandbox as environment variable during setup
- [ ] Update daemon's API client to send token via `Authorization: Bearer <token>` header
- [ ] Implement daemon token refresh: API returns a new token in `X-Daemon-Token-Refresh` response header
- [ ] Update `daemon-event` route to validate daemon tokens through the unified token system
- [ ] Add automatic token refresh in daemon HTTP client (refresh when TTL < 60s remaining)
- [ ] Remove static `DAEMON_TOKEN` environment variable and `X-Daemon-Token` header support

## Acceptance Criteria

- Daemon tokens are issued per-execution with 5-minute TTL and execution-scoped permissions
- Daemon cannot access resources outside its assigned execution context
- Token refresh is automatic and transparent — daemon never holds an expired token
- Static `X-Daemon-Token` header is fully removed; all daemon auth uses `Authorization: Bearer`
- Failed daemon token validation returns 401 with structured error indicating token type and reason
