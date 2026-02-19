# E46-S06 Task Breakdown

## T1. Create DataBoundary component

- [x] Create `apps/web/src/components/ui/data-boundary.tsx` combining React Suspense + ErrorBoundary
- [x] Support configurable fallback (loading skeleton) and errorFallback (error UI with retry)
- [x] Accept `onReset` callback for ErrorBoundary retry behavior
- [x] Export `DataBoundary`, `PageSkeleton`, `SectionSkeleton` components

## T2. Create loading skeleton components

- [x] Create page-level skeletons: `DashboardSkeleton`, `ThreadListSkeleton`, `TaskBoardSkeleton`
- [x] Create section-level skeletons: `MessageListSkeleton`, `TaskCardSkeleton`, `SidebarSkeleton`
- [x] Ensure skeletons match the layout of their corresponding content (prevent layout shift)

## T3. Create error fallback UI

- [x] Create global `ErrorFallback` component with error message, retry button, and optional detail expansion
- [x] Create route-specific error fallbacks for thread (404 thread), project (access denied), workspace (no workspaces)
- [x] Wire retry button to `queryClient.resetQueries()` for the failed query scope

## T4. Migrate pages to use Suspense queries

- [x] Convert data-fetching hooks to use `useSuspenseQuery` (TanStack Query v5) where applicable
- [x] Wrap dashboard page with `<DataBoundary>`
- [x] Wrap thread view page with `<DataBoundary>`
- [x] Wrap task board/list page with `<DataBoundary>`
- [x] Remove manual `if (isLoading)` and `if (error)` checks from migrated components

## T5. Add Next.js error.tsx and loading.tsx

- [x] Add `loading.tsx` files to route segments for automatic Suspense boundaries
- [x] Add `error.tsx` files to route segments for automatic error boundaries
- [x] Verify that nested routes compose boundaries correctly

---

Total Estimate: 8 hours (2 days)
