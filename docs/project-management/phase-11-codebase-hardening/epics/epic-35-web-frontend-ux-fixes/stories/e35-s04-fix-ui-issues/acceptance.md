# E35-S04 Acceptance Criteria

## Functional Requirements

### 1. Sidebar Navigation is Client-Side (No Full Page Reloads)

- **Criterion**: Clicking sidebar links navigates via client-side routing without full page reloads
- **Verification**:
  - Open dashboard in browser with DevTools open (Console tab)
  - Click each sidebar navigation link
  - Observe: no full page reload (no white flash, no console clear)
  - Verify: URLs update in address bar
  - Verify: page content changes smoothly without losing scroll state

### 2. Sidebar Links Use Next.js `<Link>` Component

- **Criterion**: All internal navigation links in sidebar and mobile sidebar use Next.js `<Link>`
- **Verification**:
  - Review `apps/web/src/components/sidebar/sidebar.tsx` → no `<a href>` for internal routes
  - Review `apps/web/src/components/sidebar/mobile-sidebar.tsx` → no `<a href>` for internal routes
  - External links (if any) may still use `<a href>` with target="\_blank"

### 3. No Artificial Delays in Action Cards

- **Criterion**: Sprint and task action cards execute API calls immediately without setTimeout delays
- **Verification**:
  - Open browser DevTools → Network tab
  - Trigger a sprint action (e.g., create/update from chat)
  - Observe: API request fires immediately (no delay before request appears in Network)
  - Verify: action completes in < 1 second total (was longer with delays)
  - Repeat for task action card

### 4. Sprint Names Fetched from API (Not Hardcoded)

- **Criterion**: Task proposal card displays sprint names from API, not hardcoded strings
- **Verification**:
  - Create a new sprint with a custom name
  - Refresh task proposal card page/component
  - Verify: new sprint name appears in sprint selector
  - Edit sprint name in database or UI
  - Refresh task proposal card
  - Verify: updated sprint name appears (not stale hardcoded value)
  - Delete a sprint
  - Refresh task proposal card
  - Verify: deleted sprint no longer appears

### 5. Dead Fetcher File Removed

- **Criterion**: `apps/web/src/lib/fetcher.ts` file is deleted and all functionality has been migrated
- **Verification**:
  - File should not exist: `ls apps/web/src/lib/fetcher.ts` → file not found
  - Run grep for any imports: `grep -r "fetcher" apps/web/src --include="*.ts" --include="*.tsx"` → no results (except in comments if documenting the change)
  - Any functions that were in fetcher are now in `apps/web/src/lib/client.ts`

## Code Quality Requirements

### 6. Tests All Passing

- **Criterion**: All existing and new tests pass; no regressions
- **Verification**:
  - Run `pnpm --filter web test` → all pass
  - Sidebar component tests pass
  - Action card component tests pass
  - Task proposal card tests pass
  - No test skips (no `.skip` in test files)

### 7. TypeScript Types Correct

- **Criterion**: All TypeScript strict mode checks pass
- **Verification**:
  - Run `pnpm typecheck` → no errors in `apps/web`
  - All Link components properly typed
  - All sprint API responses properly typed

### 8. ESLint Passes

- **Criterion**: No linting errors introduced by changes
- **Verification**:
  - Run `pnpm lint --filter web` → no errors
  - No unused imports after removing fetcher
  - No unused variables

### 9. No Unused Code

- **Criterion**: After changes, no dead code remains
- **Verification**:
  - No `setTimeout` calls related to action cards
  - No hardcoded sprint names in task-proposal-card
  - No imports of deleted fetcher.ts file

## Performance Requirements

### 10. Navigation Performance Improved

- **Criterion**: Sidebar navigation is faster due to client-side routing instead of full reloads
- **Verification**:
  - Measure navigation time before and after changes
  - Client-side navigation should be < 500ms (vs. full page reload ~2-3s)
  - Verify no layout shift or content jank during navigation

### 11. Action Cards Respond Faster

- **Criterion**: Sprint and task action cards complete immediately without artificial delays
- **Verification**:
  - Measure action completion time before and after
  - Should be at least 100-500ms faster (depending on original delay value)
  - Verify API is still called and completes successfully

### 12. No Performance Regression from Sprint API Fetch

- **Criterion**: Fetching sprint names from API doesn't cause noticeable delay
- **Verification**:
  - Task proposal card loads in < 1 second
  - Sprint selector shows data quickly
  - No janky loading animations

## Integration Requirements

### 13. All Sidebar Routes Work

- **Criterion**: Every sidebar navigation link still works correctly after Link migration
- **Verification**:
  - Dashboard → loads correctly
  - Tasks → loads correctly and shows tasks
  - Sprints → loads correctly and shows sprints
  - Chat → loads correctly
  - Settings (if applicable) → loads correctly
  - Each route should properly set active state in sidebar

### 14. Sprint Data Consistency

- **Criterion**: Sprint names stay in sync with actual sprint data
- **Verification**:
  - Create sprint in one part of UI
  - Task proposal card shows new sprint immediately (or after refresh)
  - Update sprint name
  - Task proposal card reflects new name
  - No stale data displayed

### 15. No Breaking Changes

- **Criterion**: All existing workflows continue to work
- **Verification**:
  - Creating tasks with sprint selection works
  - Action cards for sprints/tasks work
  - No 404 errors or missing data
  - All permissions and access controls still work

## Testing Checklist

- [ ] Sidebar component renders with `<Link>` instead of `<a href>`
- [ ] Mobile sidebar component renders with `<Link>` instead of `<a href>`
- [ ] Navigation via sidebar doesn't reload page
- [ ] Sprint action card executes immediately (no setTimeout delay)
- [ ] Task action card executes immediately (no setTimeout delay)
- [ ] Task proposal card fetches and displays sprints from API
- [ ] fetcher.ts file deleted and no imports exist
- [ ] All unit tests pass
- [ ] All component tests pass
- [ ] TypeScript strict mode: no errors
- [ ] ESLint: no errors
- [ ] Manual test: Navigate sidebar on desktop
- [ ] Manual test: Navigate sidebar on mobile
- [ ] Manual test: Trigger actions, verify immediate execution
- [ ] Manual test: Create/update sprint, verify task proposal card shows new data

## Sign-Off

- [ ] Code review passed
- [ ] All tests passing
- [ ] Performance improvements validated (faster navigation and actions)
- [ ] Sprint data properly sourced from API
- [ ] Dead code removed and codebase is cleaner
- [ ] Manual QA completed on desktop and mobile
