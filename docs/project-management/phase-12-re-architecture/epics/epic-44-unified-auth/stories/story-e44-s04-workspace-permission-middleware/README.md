# E44-S04 - Workspace Permission Middleware

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 4-5
- Status: Done

## Goal

Enforce workspace-scoped permissions on all API routes. Every authenticated request must include a workspaceId (from JWT claims or API token scope). The middleware verifies the caller has the required permission for the target workspace before the route handler executes.

## Tasks

- [x] Define permission model: `workspace:read`, `workspace:write`, `workspace:admin`, `project:*`, `thread:*`, `task:*`
- [x] Add `workspace_members` role column (owner, admin, member, viewer) to Drizzle schema
- [x] Implement `requirePermission(scope)` middleware factory in `apps/api/src/middleware/`
- [x] Wire `requirePermission` into all existing route groups with appropriate scopes
- [x] Return 403 Forbidden with structured error body when permission check fails
- [x] Add workspace context to request object (`c.get('workspace')`) for downstream route handlers

## Acceptance Criteria

- All `/api/workspaces/:id/*` routes enforce workspace membership check
- Permission middleware reads scopes from JWT claims or API token record
- Routes declare required permissions declaratively (e.g., `requirePermission('project:write')`)
- 403 response includes `{ error: 'forbidden', required: 'project:write', workspace: '...' }`
- Workspace context (id, role, permissions) is available on the request context for route handlers
