# E46-S06 Task Breakdown

## T1. Create DataBoundary component

- [ ] Create `apps/web/src/components/ui/data-boundary.tsx` combining React Suspense + ErrorBoundary
- [ ] Support configurable fallback (loading skeleton) and errorFallback (error UI with retry)
- [ ] Accept `onReset` callback for ErrorBoundary retry behavior
- [ ] Export `DataBoundary`, `PageSkeleton`, `SectionSkeleton` components

## T2. Create loading skeleton components

- [ ] Create page-level skeletons: `DashboardSkeleton`, `ThreadListSkeleton`, `TaskBoardSkeleton`
- [ ] Create section-level skeletons: `MessageListSkeleton`, `TaskCardSkeleton`, `SidebarSkeleton`
- [ ] Ensure skeletons match the layout of their corresponding content (prevent layout shift)

## T3. Create error fallback UI

- [ ] Create global `ErrorFallback` component with error message, retry button, and optional detail expansion
- [ ] Create route-specific error fallbacks for thread (404 thread), project (access denied), workspace (no workspaces)
- [ ] Wire retry button to `queryClient.resetQueries()` for the failed query scope

## T4. Migrate pages to use Suspense queries

- [ ] Convert data-fetching hooks to use `useSuspenseQuery` (TanStack Query v5) where applicable
- [ ] Wrap dashboard page with `<DataBoundary>`
- [ ] Wrap thread view page with `<DataBoundary>`
- [ ] Wrap task board/list page with `<DataBoundary>`
- [ ] Remove manual `if (isLoading)` and `if (error)` checks from migrated components

## T5. Add Next.js error.tsx and loading.tsx

- [ ] Add `loading.tsx` files to route segments for automatic Suspense boundaries
- [ ] Add `error.tsx` files to route segments for automatic error boundaries
- [ ] Verify that nested routes compose boundaries correctly

---

Total Estimate: 8 hours (2 days)
