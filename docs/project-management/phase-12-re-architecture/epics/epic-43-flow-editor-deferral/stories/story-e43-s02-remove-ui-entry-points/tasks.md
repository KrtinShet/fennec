# E43-S02 Task Breakdown

## T1. Remove navigation entries

- [ ] Remove Flow Editor items from sidebar navigation component
- [ ] Remove Flow Editor items from any header/top navigation
- [ ] Remove Flow Editor from any command palette or quick-switch entries
- [ ] Remove flow-related icons and labels from navigation config

## T2. Remove Next.js routes

- [ ] Remove Flow Editor page routes from `apps/web/src/app/`
- [ ] Remove any flow-related layout components
- [ ] Remove flow-related middleware route checks if present
- [ ] Verify no remaining routes reference flow editor pages

## T3. Remove page components

- [ ] Delete flow editor page components that render the editor UI
- [ ] Delete flow list/dashboard page components
- [ ] Delete any flow-related modal or dialog components mounted at page level
- [ ] Update any shared layout components that conditionally rendered flow content

## T4. Update tests and verify

- [ ] Update navigation tests to remove flow editor expectations
- [ ] Run `pnpm typecheck` to catch any broken imports
- [ ] Verify no 404 routes point to removed flow pages
- [ ] Verify sidebar renders correctly without flow entries

---

Total Estimate: 4 hours
