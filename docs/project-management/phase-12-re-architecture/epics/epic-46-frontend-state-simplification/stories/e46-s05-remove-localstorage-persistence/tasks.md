# E46-S05 Tasks

## T1: Create user_preferences DB schema

- [ ] Create `packages/db/src/schema/user-preferences.ts`:
  ```ts
  export const userPreferences = pgTable("user_preferences", {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id),
    currentWorkspaceId: text("current_workspace_id"),
    sidebarCollapsed: boolean("sidebar_collapsed").notNull().default(false),
    theme: text("theme").notNull().default("dark"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  });
  ```
- [ ] Export from `packages/db/src/schema/index.ts`
- [ ] Run `pnpm db:push` to apply schema to local database
- [ ] Verify table exists via `pnpm db:studio`

## T2: Create user preferences API service

- [ ] Create `apps/api/src/services/user-preferences.ts`:
  - `getUserPreferences(db, userId): Promise<UserPreferences>` — returns row or defaults
  - `upsertUserPreferences(db, userId, patch: Partial<UserPreferences>): Promise<UserPreferences>`
- [ ] Create `apps/api/src/routes/user-preferences.ts`:
  - `GET /api/user-preferences` → calls `getUserPreferences` with session userId
  - `PATCH /api/user-preferences` → calls `upsertUserPreferences` with request body
- [ ] Mount route in `apps/api/src/index.ts` after `authMiddleware`
- [ ] Add input validation with Zod: `currentWorkspaceId` (string | null), `sidebarCollapsed` (boolean), `theme` ('dark' | 'light')

## T3: Add React Query hook for user preferences

- [ ] Create `apps/web/src/api/user-preferences.ts`:
  - `useGetUserPreferences()` — `GET /api/user-preferences`
  - `useUpdateUserPreferences()` — `PATCH /api/user-preferences` mutation
- [ ] Follow existing `{ resource, resourceLoading, resourceError, resourceEmpty }` hook pattern from other API files

## T4: Hydrate session store from server preferences on login

- [ ] In `apps/web/src/app/(dashboard)/layout.tsx` (or a new `PreferencesHydrator` component):
  - Call `useGetUserPreferences()` on mount
  - When data arrives, call `setCurrentWorkspaceId(prefs.currentWorkspaceId)` and `setSidebarCollapsed(prefs.sidebarCollapsed)` on the session store
- [ ] Show loading skeleton while preferences are loading (prevent flash of wrong workspace)
- [ ] Only hydrate if store values are null/default (don't overwrite user's in-session changes)

## T5: Sync store changes back to server

- [ ] Add Zustand `subscribe` in `apps/web/src/store/session.ts` to watch `currentWorkspaceId` and `sidebarCollapsed`
- [ ] On change, debounce 500ms then call `PATCH /api/user-preferences` with updated values
- [ ] Use `fetch` directly or the mutation from T3 — avoid importing React hooks into the store
- [ ] Handle PATCH failure gracefully: log error, do not revert store state (store is source of truth)

## T6: Remove all localStorage and sessionStorage fallbacks

- [ ] Remove `sessionStorage` persistence from Zustand store (`persist` middleware removed)
- [ ] Grep for `localStorage.getItem`, `localStorage.setItem`, `localStorage.removeItem` in `apps/web/src/` → all should return zero results
- [ ] Grep for `sessionStorage` in `apps/web/src/store/` → zero results
- [ ] Verify no remaining `fennec-*` localStorage keys anywhere in codebase

## T7: Cross-device and cross-tab verification

- [ ] Sign in on Browser A, select Workspace X
- [ ] Sign in on Browser B with same account
- [ ] Verify Browser B shows Workspace X selected
- [ ] Toggle sidebar on Browser A, reload in Browser B — sidebar state matches
- [ ] `pnpm test` — all tests green
