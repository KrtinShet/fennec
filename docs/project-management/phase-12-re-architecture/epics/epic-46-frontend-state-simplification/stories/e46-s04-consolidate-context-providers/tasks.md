# E46-S04 Tasks

## T1: Migrate sidebar-context.tsx consumers

- [ ] Grep `useSidebar` in `apps/web/src/` — list all files
- [ ] In each consumer, replace `const { collapsed, toggle } = useSidebar()` with:
  ```ts
  const collapsed = useSidebarCollapsed();
  const { toggleSidebar } = useSessionStore();
  ```
- [ ] Verify all sidebar toggle buttons work after replacement
- [ ] Remove `SidebarProvider` from `apps/web/src/app/(dashboard)/layout.tsx` (or wherever it's mounted)
- [ ] Delete `apps/web/src/contexts/sidebar-context.tsx`
- [ ] Run `pnpm typecheck` — zero errors

## T2: Migrate project-context.tsx consumers

- [ ] Grep `useProject` in `apps/web/src/` — list all files
- [ ] In each consumer, replace `const { currentProject, setCurrentProject, projects } = useProject()` with:
  ```ts
  const currentProject = useCurrentProject();
  const { currentProjectId, data: projects } =
    useGetProjects(currentWorkspaceId);
  const { setCurrentProjectId } = useSessionStore();
  ```
- [ ] Verify project switcher UI still works
- [ ] Remove `ProjectProvider` from layout
- [ ] Delete `apps/web/src/contexts/project-context.tsx`
- [ ] Run `pnpm typecheck` — zero errors

## T3: Migrate workspace-context.tsx consumers

- [ ] Grep `useWorkspace` in `apps/web/src/` — list all files (expect many)
- [ ] Create migration plan: list each file, the specific properties accessed, and the replacement
- [ ] For each consumer, replace `const { currentWorkspace } = useWorkspace()` with:
  ```ts
  const currentWorkspace = useCurrentWorkspace();
  ```
- [ ] Replace `const { workspaces } = useWorkspace()` with:
  ```ts
  const { data: workspaces } = useGetWorkspaces();
  ```
- [ ] Replace `createWorkspace(...)` calls with `useCreateWorkspace()` mutation from `apps/web/src/api/workspace.ts`
- [ ] Replace `deleteWorkspace(...)` calls with `useDeleteWorkspace()` mutation
- [ ] Remove `WorkspaceProvider` from layout
- [ ] Delete `apps/web/src/contexts/workspace-context.tsx`
- [ ] Run `pnpm typecheck` — zero errors

## T4: Update app layout and provider tree

- [ ] Open `apps/web/src/app/(dashboard)/layout.tsx` — remove all deleted providers
- [ ] Verify remaining providers: `QueryProvider`, `WebSocketProvider`, `NotificationProvider`
- [ ] Add session store hydration in layout: on mount, call `setWorkspaceFromList(workspaces)` if no workspace is selected
- [ ] Verify protected route still redirects to login if unauthenticated
- [ ] Run full app manually — dashboard loads, workspace visible, sidebar toggles

## T5: Remove unused exports and dead code

- [ ] Check `apps/web/src/contexts/index.tsx` (if exists) — remove exports for deleted contexts
- [ ] Grep for `Workspace`, `WorkspaceContextValue`, `ProjectContextValue`, `SidebarContextValue` types — remove if only defined in deleted context files
- [ ] Grep for `STORAGE_KEY = 'fennec-workspace-id'` — verify removed
- [ ] Grep for `fennec-project-id-` localStorage key — verify removed
- [ ] Grep for `COLLAPSED_KEY = 'fennec-sidebar-collapsed'` — verify removed
- [ ] Run `pnpm build` — no build errors

## T6: Regression test all real-time features

- [ ] Load dashboard — workspace selection works
- [ ] Switch workspace — project list updates
- [ ] Switch project — thread list updates
- [ ] Toggle sidebar — state persists on page reload (sessionStorage)
- [ ] Start an agent task — streaming updates appear in thread view
- [ ] Receive a notification — notification toast appears
- [ ] `pnpm test` — all tests green
