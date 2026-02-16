# E28-S01 Task Breakdown

## T1: Database Schema

- [x] Create `workspace_settings` table in `packages/db/src/schema/workspace-settings.ts`: workspaceId (PK/FK), defaultModelId, defaultHarness, notificationPrefs (JSONB), agentConfig (JSONB — retries, timeout, costLimit), codeStyle (text), updatedAt
- [x] Add indexes on workspaceId
- [x] Export from `@fennec/db`
- [x] Run `pnpm db:push`

## T2: Settings Service

- [x] Create `apps/api/src/services/workspace-settings.ts`
- [x] `getSettings({ db, workspaceId })`: returns settings with defaults for missing fields
- [x] `updateSettings({ db, workspaceId, updates })`: partial update with validation
- [x] Define default values: defaultModelId = "claude-sonnet-4-5-20250929", defaultHarness = "claude", agentConfig = { maxRetries: 2, timeoutMs: 600000, costLimitUsd: 5 }
- [x] Add in-memory cache with 5-minute TTL for frequently accessed settings

## T3: API Routes

- [x] Add to `apps/api/src/routes/workspace.ts`:
  - `GET /workspaces/:workspaceId/settings` — returns settings
  - `PUT /workspaces/:workspaceId/settings` — updates settings
- [x] Validate input: defaultHarness must be a valid HarnessId, agentConfig values must be positive numbers, etc.
- [x] Also expose budget fields: update `updateWorkspace` to accept budget fields (daily, weekly, monthly USD, hard stop, auto downgrade)

## T4: Frontend Migration

- [x] Create `useWorkspaceSettings()` hook in `apps/web/src/api/workspace.ts` — fetches from API instead of localStorage
- [x] Create `useUpdateWorkspaceSettings()` mutation hook
- [x] Migrate settings page tabs to use API hooks:
  - AI & Agents tab: defaultModelId, defaultHarness → API
  - Workspace tab: budget controls → API (update workspace budget fields)
  - Project tab: agentConfig, codeStyle → API
- [x] Add loading states while settings are fetched
- [x] Remove localStorage-based settings code (or keep as fallback)

## T5: Testing

- [x] Service test: CRUD operations, default values, cache invalidation
- [x] API test: settings routes with valid/invalid input
- [x] Verify agent dispatch reads settings from API (not localStorage)

---

Total Estimate: 3 days
