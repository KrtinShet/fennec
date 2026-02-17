# E35-S04 Tasks

## T1: Fix sidebar navigation to use Next.js `<Link href>` instead of `<a href>`

- [ ] Review `apps/web/src/components/sidebar/sidebar.tsx:97`
  - [ ] Identify all `<a href>` elements for internal navigation
  - [ ] Replace each with Next.js `<Link href>` component
  - [ ] Ensure href values remain the same (relative or absolute paths)
  - [ ] Test that sidebar links navigate without full page reload

- [ ] Review `apps/web/src/components/sidebar/mobile-sidebar.tsx:88,134`
  - [ ] Identify all `<a href>` elements for internal navigation
  - [ ] Replace each with Next.js `<Link href>` component
  - [ ] Ensure href values remain the same
  - [ ] Test that mobile sidebar links navigate without full page reload

- [ ] Test all sidebar routes after change:
  - [ ] Navigate through each sidebar menu item
  - [ ] Verify no full page reloads occur (check page flash/refresh)
  - [ ] Verify URLs update correctly in address bar
  - [ ] Verify page content updates correctly

- [ ] Performance check:
  - [ ] Measure navigation time before and after (should be faster)
  - [ ] Verify no console errors from Link components

## T2: Remove artificial delays from action cards

- [ ] Review `apps/web/src/components/chat/sprint-action-card.tsx:45`
  - [ ] Identify the `setTimeout` delay before API call
  - [ ] Understand why the delay exists (check git history or comments)
  - [ ] Remove the `setTimeout` wrapper
  - [ ] Call API immediately without delay
  - [ ] Test sprint action card still works correctly without delay

- [ ] Review `apps/web/src/components/chat/task-action-card.tsx:74`
  - [ ] Identify the `setTimeout` delay before API call
  - [ ] Understand why the delay exists
  - [ ] Remove the `setTimeout` wrapper
  - [ ] Call API immediately without delay
  - [ ] Test task action card still works correctly without delay

- [ ] Verify no timing-dependent code breaks:
  - [ ] Search codebase for any code that depends on action card delays
  - [ ] Ensure tests account for immediate API calls (not assuming delay)

- [ ] Manual testing:
  - [ ] Test sprint action in chat
  - [ ] Verify action completes immediately (no artificial pause)
  - [ ] Test task action in chat
  - [ ] Verify action completes immediately
  - [ ] Monitor Network tab to confirm API calls execute immediately

## T3: Fetch sprint names from API instead of hardcoding

- [ ] Review `apps/web/src/components/chat/task-proposal-card.tsx:444-449`
  - [ ] Identify the hardcoded sprint names
  - [ ] Determine which API endpoint provides sprint data
  - [ ] Check if `useGetSprints()` or similar hook exists in `apps/web/src/api/`

- [ ] If hook doesn't exist, create `useGetSprints()`:
  - [ ] Query `/api/sprints` or `/api/projects/*/sprints`
  - [ ] Return sprint list with ID and name
  - [ ] Handle loading/error states

- [ ] Update task-proposal-card.tsx:
  - [ ] Remove hardcoded sprint names/values
  - [ ] Use `useGetSprints()` hook to fetch sprints
  - [ ] Handle loading state (show spinner or placeholder)
  - [ ] Handle error state (show fallback or error message)
  - [ ] Map actual sprint data to any dropdowns/selectors
  - [ ] Test that sprint names update when sprints are created/updated

- [ ] Manual testing:
  - [ ] Create new sprint
  - [ ] Verify task proposal card immediately shows new sprint
  - [ ] Update sprint name
  - [ ] Verify task proposal card shows updated name
  - [ ] Delete sprint
  - [ ] Verify task proposal card removes deleted sprint

## T4: Delete dead `fetcher.ts` file

- [ ] Search for imports of `apps/web/src/lib/fetcher.ts`:
  - [ ] Run: `grep -r "from.*fetcher" apps/web/src --include="*.ts" --include="*.tsx"`
  - [ ] Run: `grep -r "import.*fetcher" apps/web/src --include="*.ts" --include="*.tsx"`
  - [ ] If imports exist, update them to use `apps/web/src/lib/client.ts` instead

- [ ] Compare functionality:
  - [ ] Review `fetcher.ts` exports/functions
  - [ ] Verify equivalent functionality exists in `client.ts`
  - [ ] Ensure no unique functionality is lost

- [ ] Delete the file:
  - [ ] Delete `apps/web/src/lib/fetcher.ts`
  - [ ] Verify no TypeScript errors after deletion
  - [ ] Verify tests still pass

- [ ] Final verification:
  - [ ] Run `pnpm typecheck` → no errors
  - [ ] Run `pnpm lint --filter web` → no errors
  - [ ] Run `pnpm --filter web test` → all pass

## Acceptance Criteria

All tasks completed with:

- Sidebar navigation uses `<Link>` instead of `<a href>`
- No artificial delays in sprint-action-card or task-action-card
- Sprint names fetched from API in task-proposal-card
- `fetcher.ts` file deleted
- All tests passing
- No TypeScript errors
- No ESLint warnings
- Navigation performs faster (client-side, no reloads)
