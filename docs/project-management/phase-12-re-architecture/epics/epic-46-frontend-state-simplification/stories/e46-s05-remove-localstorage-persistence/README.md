# E46-S05 - Remove localStorage Persistence

**Status**: Not Started
**Priority**: MEDIUM
**Sprint**: SPR-24 (Days 4-5)
**Epic**: [E46 - Frontend State Simplification](../../README.md)

## Goal

Replace all localStorage-based state persistence with a server-synced user preferences API so that workspace selection and UI preferences are consistent across devices and browser tabs.

## Problem Statement

After E46-S04 removes the legacy context providers, the Zustand session store (from E46-S02) uses `sessionStorage` as a temporary fallback for sidebar state. This is tab-local and resets on new sessions. More critically, workspace selection was in `localStorage` — if the user opens Fennec in a new browser, they have no remembered workspace.

The correct approach: persist user preferences (active workspace, sidebar collapsed state) to the API as part of the user settings. These are loaded on login and saved on change.

## Solution

1. Create a `user_preferences` table in the database
2. Create a `GET /api/user-preferences` and `PATCH /api/user-preferences` API
3. On app load (after auth), fetch preferences and hydrate the session store
4. On preference change (workspace switch, sidebar toggle), debounce a PATCH request
5. Remove all `localStorage` and `sessionStorage` fallbacks from the session store

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- `packages/db/src/schema/` — Drizzle schema directory
- `apps/api/src/routes/` — Hono route handlers
- `apps/api/src/services/` — Business logic
- `apps/web/src/store/session.ts` — session store (from E46-S02)
- `apps/web/src/app/(dashboard)/layout.tsx` — hydration point

## Risks & Mitigations

| Risk                                                                  | Mitigation                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Preferences PATCH fires on every keystroke                            | Debounce 500ms using `setTimeout` in store middleware                                |
| Preferences not loaded before first render (flash of wrong workspace) | Show loading skeleton until preferences are hydrated                                 |
| User preferences schema migration breaking existing users             | Add all columns as nullable with defaults; existing users get defaults on first load |
