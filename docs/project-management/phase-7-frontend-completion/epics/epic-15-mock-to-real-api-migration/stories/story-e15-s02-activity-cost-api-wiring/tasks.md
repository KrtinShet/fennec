# E15-S02: Tasks

## T1: Verify activity API route exists and returns correct data shape

- [x] Check `apps/api/src/routes/activity.ts` exists with GET endpoint
- [x] Verify response shape matches `ActivityEvent` type
- [x] Hook calls `/api/projects/:projectId/activity` with limit parameter
- [x] Pagination via `limit` query parameter

## T2: Verify cost API route exists and returns correct data shape

- [x] Check `apps/api/src/routes/cost.ts` exists with GET endpoint
- [x] Verify response returns `{ summary, timeSeries, taskCosts, budgetLimit }`
- [x] Multiple cost hooks: by project, by workspace, by model, time series, by thread
- [x] Aggregation query support via `groupBy`, `from`/`to` time range parameters

## T3: Wire activity.ts hook to real endpoint, remove mock fallback

- [x] `useGetActivity` calls `/api/projects/:projectId/activity` via `apiClient`
- [x] No mock data fallback logic present
- [x] Hook returns `{ events, eventsLoading, eventsError, eventsEmpty }` pattern
- [x] Supports `limit` query parameter for filtering

## T4: Wire cost.ts hook to real endpoint, remove mock fallback

- [x] `useGetCosts` calls `/api/projects/:projectId/costs` via `apiClient`
- [x] No mock data fallback logic present
- [x] Hook returns `{ summary, timeSeries, taskCosts, budgetLimit, costsLoading, costsError }` pattern
- [x] Additional hooks: `useGetWorkspaceCosts`, `useGetCostByModel`, `useGetCostTimeSeries` with time range params

## T5: Wire dashboard.ts to aggregate from real endpoints

- [x] `useGetDashboard` calls `/api/projects/:projectId/dashboard` via `apiClient`
- [x] Dashboard aggregates: running tasks, sprint progress, cost burn, recent activity
- [x] No mock data fallback logic present
- [x] Returns memoized dashboard data with loading/error states
