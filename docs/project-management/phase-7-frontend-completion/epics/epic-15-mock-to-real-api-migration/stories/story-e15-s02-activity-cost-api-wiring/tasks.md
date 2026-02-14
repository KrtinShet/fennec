# E15-S02: Tasks

## T1: Verify activity API route exists and returns correct data shape

- [ ] Check `apps/api/src/routes/activity.ts` exists with GET endpoint
- [ ] Verify response shape matches `ActivityEvent` type: `{ id, type, title, description, threadId, taskId, createdAt }`
- [ ] Test endpoint with curl or API client to confirm data returns
- [ ] Add pagination support (cursor-based) if not present

## T2: Verify cost API route exists and returns correct data shape

- [ ] Check `apps/api/src/routes/cost.ts` exists with GET endpoint
- [ ] Verify response shape matches `CostEvent` type: `{ id, threadId, taskId, workspaceId, model, inputTokens, outputTokens, costUsd, createdAt }`
- [ ] Test endpoint with curl or API client to confirm data returns
- [ ] Add aggregation query support (by workspace, project, time period)

## T3: Wire activity.ts hook to real endpoint, remove mock fallback

- [ ] Update `useGetActivity` to call `/api/workspaces/:workspaceId/activity`
- [ ] Remove any mock data fallback logic
- [ ] Ensure the hook returns `{ activity, activityLoading, activityError, activityEmpty }` pattern
- [ ] Add query parameters for filtering (type, dateRange)

## T4: Wire cost.ts hook to real endpoint, remove mock fallback

- [ ] Update `useGetCosts` to call `/api/workspaces/:workspaceId/costs`
- [ ] Remove any mock data fallback logic
- [ ] Ensure the hook returns `{ costs, costsLoading, costsError, costsEmpty }` pattern
- [ ] Add query parameters for aggregation (groupBy, timeRange)

## T5: Wire dashboard.ts to aggregate from real endpoints

- [ ] Update `useGetDashboard` to call `/api/workspaces/:workspaceId/dashboard`
- [ ] Ensure dashboard aggregates: active threads count, total cost, recent activity, task status breakdown
- [ ] Remove any mock data fallback logic
- [ ] Verify dashboard loads correctly with real data
