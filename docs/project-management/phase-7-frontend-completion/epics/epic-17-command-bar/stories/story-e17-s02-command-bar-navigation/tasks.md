# E17-S02: Tasks

## T1: Navigate to thread by title/ID

- [x] Selecting a thread result navigates to `/chat/:threadId` (app routing convention)
- [x] Show thread status icon alongside title in results
- [x] Support searching by thread ID (added to value + keywords)
- [x] Close command bar after navigation

## T2: Navigate to task by title/ID

- [x] Selecting a task result navigates to the task detail view (`/tasks?task=:taskId`)
- [x] Show task status icon alongside title in results
- [x] Support searching by task ID (added to value + keywords)
- [x] Close command bar after navigation

## T3: Navigate to project

- [x] Selecting a project result navigates to `/projects/:projectId`
- [x] Show project icon alongside name in results
- [x] Display task count and description for each project in secondary text
- [x] Close command bar after navigation

## T4: Navigate to settings pages

- [x] Add settings section to command bar (General, Workspace, Integrations, Account, Billing)
- [x] Each settings option navigates to the corresponding settings page (`/settings?tab=:tab`)
- [x] Show settings icon alongside page name
- [x] Settings results appear when typing "settings" or specific page names

## T5: Add keyboard navigation (arrow keys, enter to select)

- [x] Arrow Up/Down moves the highlight between results (cmdk built-in)
- [x] Enter key selects the highlighted result and navigates (cmdk built-in)
- [x] Tab key moves between result groups (cmdk built-in)
- [x] Highlighted result is visually distinct (background color via aria-selected styles)
- [x] Wrap around: pressing Down on last item goes to first, and vice versa (cmdk `loop` prop)
- [x] Maintain highlight position when results update (cmdk built-in)
