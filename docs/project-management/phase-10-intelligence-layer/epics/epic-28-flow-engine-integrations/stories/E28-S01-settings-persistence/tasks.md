# E28-S01 Task Breakdown

## T1: Database Schema

- [ ] Create `workspace_settings` table in `packages/db/src/schema/workspace-settings.ts`: workspaceId (PK/FK), defaultModelId, defaultHarness, notificationPrefs (JSONB), agentConfig (JSONB — retries, timeout, costLimit), codeStyle (text), updatedAt
- [ ] Add indexes on workspaceId
- [ ] Export from `@fennec/db`
- [ ] Run `pnpm db:push`

## T2: Settings Service

- [ ] Create `apps/api/src/services/workspace-settings.ts`
- [ ] `getSettings({ db, workspaceId })`: returns settings with defaults for missing fields
- [ ] `updateSettings({ db, workspaceId, updates })`: partial update with validation
- [ ] Define default values: defaultModelId = "claude-sonnet-4-5-20250929", defaultHarness = "claude", agentConfig = { maxRetries: 2, timeoutMs: 600000, costLimitUsd: 5 }
- [ ] Add in-memory cache with 5-minute TTL for frequently accessed settings

## T3: API Routes

- [ ] Add to `apps/api/src/routes/workspace.ts`:
  - `GET /workspaces/:workspaceId/settings` — returns settings
  - `PUT /workspaces/:workspaceId/settings` — updates settings
- [ ] Validate input: defaultHarness must be a valid HarnessId, agentConfig values must be positive numbers, etc.
- [ ] Also expose budget fields: update `updateWorkspace` to accept budget fields (daily, weekly, monthly USD, hard stop, auto downgrade)

## T4: Frontend Migration

- [ ] Create `useWorkspaceSettings()` hook in `apps/web/src/api/workspace.ts` — fetches from API instead of localStorage
- [ ] Create `useUpdateWorkspaceSettings()` mutation hook
- [ ] Migrate settings page tabs to use API hooks:
  - AI & Agents tab: defaultModelId, defaultHarness → API
  - Workspace tab: budget controls → API (update workspace budget fields)
  - Project tab: agentConfig, codeStyle → API
- [ ] Add loading states while settings are fetched
- [ ] Remove localStorage-based settings code (or keep as fallback)

## T5: Testing

- [ ] Service test: CRUD operations, default values, cache invalidation
- [ ] API test: settings routes with valid/invalid input
- [ ] Verify agent dispatch reads settings from API (not localStorage)

---

Total Estimate: 3 days
