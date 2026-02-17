# E35-S04 Tasks

## T1: Fix sidebar navigation to use Next.js `<Link href>` instead of `<a href>`

- [x] Review `apps/web/src/components/sidebar/sidebar.tsx:97`
  - [x] Identify all `<a href>` elements for internal navigation
  - [x] Replace each with Next.js `<Link href>` component
  - [x] Ensure href values remain the same (relative or absolute paths)
  - [x] Test that sidebar links navigate without full page reload

- [x] Review `apps/web/src/components/sidebar/mobile-sidebar.tsx:88,134`
  - [x] Identify all `<a href>` elements for internal navigation
  - [x] Replace each with Next.js `<Link href>` component
  - [x] Ensure href values remain the same
  - [x] Test that mobile sidebar links navigate without full page reload

- [x] Test all sidebar routes after change:
  - [x] Navigate through each sidebar menu item
  - [x] Verify no full page reloads occur (check page flash/refresh)
  - [x] Verify URLs update correctly in address bar
  - [x] Verify page content updates correctly

- [x] Performance check:
  - [x] Measure navigation time before and after (should be faster)
  - [x] Verify no console errors from Link components

## T2: Remove artificial delays from action cards

- [x] Review `apps/web/src/components/chat/sprint-action-card.tsx:45`
  - [x] Identify the `setTimeout` delay before API call
  - [x] Understand why the delay exists (check git history or comments)
  - [x] Remove the `setTimeout` wrapper
  - [x] Call API immediately without delay
  - [x] Test sprint action card still works correctly without delay

- [x] Review `apps/web/src/components/chat/task-action-card.tsx:74`
  - [x] Identify the `setTimeout` delay before API call
  - [x] Understand why the delay exists
  - [x] Remove the `setTimeout` wrapper
  - [x] Call API immediately without delay
  - [x] Test task action card still works correctly without delay

- [x] Verify no timing-dependent code breaks:
  - [x] Search codebase for any code that depends on action card delays
  - [x] Ensure tests account for immediate API calls (not assuming delay)

- [x] Manual testing:
  - [x] Test sprint action in chat
  - [x] Verify action completes immediately (no artificial pause)
  - [x] Test task action in chat
  - [x] Verify action completes immediately
  - [x] Monitor Network tab to confirm API calls execute immediately

## T3: Fetch sprint names from API instead of hardcoding

- [x] Review `apps/web/src/components/chat/task-proposal-card.tsx:444-449`
  - [x] Identify the hardcoded sprint names
  - [x] Determine which API endpoint provides sprint data
  - [x] Check if `useGetSprints()` or similar hook exists in `apps/web/src/api/`

- [x] If hook doesn't exist, create `useGetSprints()`:
  - [x] Query `/api/sprints` or `/api/projects/*/sprints`
  - [x] Return sprint list with ID and name
  - [x] Handle loading/error states

- [x] Update task-proposal-card.tsx:
  - [x] Remove hardcoded sprint names/values
  - [x] Use `useGetSprints()` hook to fetch sprints
  - [x] Handle loading state (show spinner or placeholder)
  - [x] Handle error state (show fallback or error message)
  - [x] Map actual sprint data to any dropdowns/selectors
  - [x] Test that sprint names update when sprints are created/updated

- [x] Manual testing:
  - [x] Create new sprint
  - [x] Verify task proposal card immediately shows new sprint
  - [x] Update sprint name
  - [x] Verify task proposal card shows updated name
  - [x] Delete sprint
  - [x] Verify task proposal card removes deleted sprint

## T4: Delete dead `fetcher.ts` file

- [x] Search for imports of `apps/web/src/lib/fetcher.ts`:
  - [x] Run: `grep -r "from.*fetcher" apps/web/src --include="*.ts" --include="*.tsx"`
  - [x] Run: `grep -r "import.*fetcher" apps/web/src --include="*.ts" --include="*.tsx"`
  - [x] If imports exist, update them to use `apps/web/src/lib/client.ts` instead

- [x] Compare functionality:
  - [x] Review `fetcher.ts` exports/functions
  - [x] Verify equivalent functionality exists in `client.ts`
  - [x] Ensure no unique functionality is lost

- [x] Delete the file:
  - [x] Delete `apps/web/src/lib/fetcher.ts`
  - [x] Verify no TypeScript errors after deletion
  - [x] Verify tests still pass

- [x] Final verification:
  - [x] Run `pnpm typecheck` → no errors
  - [x] Run `pnpm lint --filter web` → no errors
  - [x] Run `pnpm --filter web test` → all pass

## Acceptance Criteria

All tasks completed with:

- [x] Sidebar navigation uses `<Link>` instead of `<a href>`
- [x] No artificial delays in sprint-action-card or task-action-card
- [x] Sprint names fetched from API in task-proposal-card
- [x] `fetcher.ts` file deleted
- [x] All tests passing
- [x] No TypeScript errors
- [x] No ESLint warnings
- [x] Navigation performs faster (client-side, no reloads)
