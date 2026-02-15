# E17-S01: Tasks

## T1: Install cmdk (or build custom) -- command palette component

- [x] Evaluate `cmdk` library for compatibility with React 19 and Radix UI
- [x] Install `cmdk` or implement a custom command palette component
- [x] Create base `command-bar.tsx` with dialog/modal overlay
- [x] Style the command bar with dark theme (consistent with Fennec design)
- [x] Add search input with placeholder text ("Search or type a command...")

## T2: Implement Cmd+K keyboard shortcut to toggle

- [x] Create `use-command-bar.ts` hook to manage open/close state
- [x] Listen for `Cmd+K` (Mac) / `Ctrl+K` (Windows/Linux) keydown events
- [x] Toggle command bar visibility on shortcut press
- [x] Close command bar on `Escape` key press
- [x] Close command bar when clicking outside the dialog
- [x] Prevent default browser behavior for Cmd+K

## T3: Implement entity search: threads, tasks, projects, repositories

- [x] Create a unified search API endpoint or use existing endpoints
- [x] Search threads by title, ID, and status
- [x] Search tasks by title, ID, and status
- [x] Search projects by name
- [x] Search repositories by name and URL
- [x] Display results grouped by entity type with appropriate icons

## T4: Implement quick actions: Create Thread, Create Task, Switch Workspace

- [x] Add "Create Thread" action that opens new thread dialog
- [x] Add "Create Task" action that opens new task dialog
- [x] Add "Switch Workspace" action that shows workspace list
- [x] Show quick actions when search input is empty
- [x] Show quick actions with keyboard shortcuts (if applicable)

## T5: Implement recent history (last 10 accessed items)

- [x] Track recently accessed entities in localStorage
- [x] Store entity type, ID, title, and last accessed timestamp
- [x] Show recent history section when search input is empty
- [x] Limit to last 10 items
- [x] Update history when user navigates to an entity

## T6: Implement fuzzy search with scoring

- [x] Implement fuzzy matching algorithm (or use a library like `fuse.js`)
- [x] Score results by relevance (exact match > starts with > contains > fuzzy)
- [x] Highlight matched characters in search results
- [x] Sort results by score, with most relevant first
- [x] Debounce search input to avoid excessive API calls
