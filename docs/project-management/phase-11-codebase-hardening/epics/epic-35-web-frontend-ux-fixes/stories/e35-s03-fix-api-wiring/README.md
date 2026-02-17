# E35-S03 - Fix API Wiring

**Status**: In Progress
**Priority**: HIGH
**Week**: 36 (Days 1-3)
**Epic**: [E35 - Web Frontend UX Fixes](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/README.md)

## Goal

Fix API endpoint paths and mutation parameter issues that prevent proper data persistence and feature functionality.

## Problem Statement

Several API wiring issues exist across the codebase:

1. **Task Creation Missing Parameters**: `useCreateTask` in `apps/web/src/api/task.ts:86-100` does not include `model` and `agentHarness` parameters in POST body. These are required for proper task execution setup.

2. **Flow Save Not Persisting**: `apps/web/src/app/(dashboard)/flows/new/page.tsx:230` navigates away without calling `useCreateFlow` mutation, so flow data is never saved to the API.

3. **Task Detail Sheet Wrong Paths**: `apps/web/src/components/tasks/task-detail-sheet.tsx:95,119` uses incorrect API paths without `/api/` prefix or project scoping, causing 404 errors.

4. **Link Project Dialog Wrong Paths**: `apps/web/src/components/workspace/link-project-dialog.tsx:44,79` uses incorrect API paths, breaking project linking.

**Impacts**:

- Tasks created without model/agent configuration
- Flow work not persisted to database
- Task details fail to load/update
- Project linking fails silently

## Solution

1. Add missing parameters to task creation mutation
2. Wire up flow creation mutation instead of just navigating
3. Fix API paths in task detail sheet (add `/api/` prefix and project scoping)
4. Fix API paths in link project dialog (add `/api/` prefix)
5. Add comprehensive tests for each fix

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- Task API: `apps/web/src/api/task.ts`
- Task routes: `apps/api/src/routes/tasks.ts`
- Flow API: `apps/web/src/api/flow.ts`
- Task detail sheet: `apps/web/src/components/tasks/task-detail-sheet.tsx`
- Link project dialog: `apps/web/src/components/workspace/link-project-dialog.tsx`

## Risks & Mitigations

| Risk                                 | Mitigation                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| Adding params breaks existing tasks  | Add optional parameters with defaults; test backward compatibility            |
| Flow mutation side effects           | Verify flow creation doesn't have unintended side effects; add error handling |
| API path changes break existing code | Add path constants to avoid string duplication; test all affected endpoints   |
| Task detail updates fail silently    | Add proper error handling and user-facing error messages                      |
