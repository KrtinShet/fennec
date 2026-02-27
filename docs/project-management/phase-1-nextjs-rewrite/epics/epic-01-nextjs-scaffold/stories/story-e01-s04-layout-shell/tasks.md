# E01-S04 Tasks — Layout Shell

**Estimate:** 8 hours (1 day)

## T1. Root Layout

- Create `app/layout.tsx` with QueryClientProvider, sidebar, and main content area
- Three-column grid: thin collapsible nav (60px collapsed, 200px expanded), main content (flex-1), optional right panel slot (0 or 400px)
- Wrap with required providers (React Query, theme, etc.)

## T2. Sidebar Navigation

- Port `apps/web/src/components/Sidebar.tsx`
- Collapsible hover-expand behavior (60px collapsed, 200px expanded)
- Global nav items: Mission Control, Projects, Chat, Costs, Settings
- Project-scoped nav when in `/projects/[id]` routes
- Active route highlighting

## T3. Breadcrumb Header

- Dynamic breadcrumbs based on current route
- "Fennec / Project Name / Board" style formatting
- Use Next.js `usePathname` and `useParams` for route-aware rendering
- Project name resolved from API when in project context

## T4. Command Bar

- Port `apps/web/src/components/CommandBar.tsx` for Cmd+K navigation
- Update for Next.js router (use `useRouter().push()` instead of view state)
- Search across projects, tasks, and navigation routes
- Keyboard-only navigation within the command bar

## T5. Status Bar

- Port `apps/web/src/components/StatusBar.tsx`
- Daemon connection indicator (connected/disconnected)
- Active agent count
- Version display

## T6. Verification

- Layout renders with sidebar, main area, and header at all routes
- Cmd+K opens command bar and navigates correctly
- Sidebar collapses/expands on hover
- Breadcrumbs update per route
- Status bar shows daemon connection state
