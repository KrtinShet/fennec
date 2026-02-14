# E17-S02: Tasks

## T1: Navigate to thread by title/ID

- [ ] Selecting a thread result navigates to `/workspaces/:workspaceId/threads/:threadId`
- [ ] Show thread status icon alongside title in results
- [ ] Support searching by thread ID (e.g., "THR-123")
- [ ] Close command bar after navigation

## T2: Navigate to task by title/ID

- [ ] Selecting a task result navigates to the task's thread or task detail view
- [ ] Show task status icon alongside title in results
- [ ] Support searching by task ID (e.g., "TSK-456")
- [ ] Close command bar after navigation

## T3: Navigate to project

- [ ] Selecting a project result navigates to `/workspaces/:workspaceId/projects/:projectId`
- [ ] Show project icon alongside name in results
- [ ] Display repository count for each project in secondary text
- [ ] Close command bar after navigation

## T4: Navigate to settings pages

- [ ] Add settings section to command bar (General, Workspace, Integrations, Billing)
- [ ] Each settings option navigates to the corresponding settings page
- [ ] Show settings icon alongside page name
- [ ] Settings results appear when typing "settings" or specific page names

## T5: Add keyboard navigation (arrow keys, enter to select)

- [ ] Arrow Up/Down moves the highlight between results
- [ ] Enter key selects the highlighted result and navigates
- [ ] Tab key moves between result groups
- [ ] Highlighted result is visually distinct (background color)
- [ ] Wrap around: pressing Down on last item goes to first, and vice versa
- [ ] Maintain highlight position when results update (search refinement)
