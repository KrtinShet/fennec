# E43-S02 Task Breakdown

## T1. Remove navigation entries

- [x] Remove Flow Editor items from sidebar navigation component
- [x] Remove Flow Editor items from any header/top navigation
- [x] Remove Flow Editor from any command palette or quick-switch entries
- [x] Remove flow-related icons and labels from navigation config

## T2. Remove Next.js routes

- [x] Remove Flow Editor page routes from `apps/web/src/app/`
- [x] Remove any flow-related layout components
- [x] Remove flow-related middleware route checks if present
- [x] Verify no remaining routes reference flow editor pages

## T3. Remove page components

- [x] Delete flow editor page components that render the editor UI
- [x] Delete flow list/dashboard page components
- [x] Delete any flow-related modal or dialog components mounted at page level
- [x] Update any shared layout components that conditionally rendered flow content

## T4. Update tests and verify

- [x] Update navigation tests to remove flow editor expectations
- [x] Run `pnpm typecheck` to catch any broken imports
- [x] Verify no 404 routes point to removed flow pages
- [x] Verify sidebar renders correctly without flow entries

---

Total Estimate: 4 hours
