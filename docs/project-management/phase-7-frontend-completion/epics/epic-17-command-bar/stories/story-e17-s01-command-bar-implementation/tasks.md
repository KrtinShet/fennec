# E17-S01: Tasks

## T1: Install cmdk (or build custom) -- command palette component

- [ ] Evaluate `cmdk` library for compatibility with React 19 and Radix UI
- [ ] Install `cmdk` or implement a custom command palette component
- [ ] Create base `command-bar.tsx` with dialog/modal overlay
- [ ] Style the command bar with dark theme (consistent with Fennec design)
- [ ] Add search input with placeholder text ("Search or type a command...")

## T2: Implement Cmd+K keyboard shortcut to toggle

- [ ] Create `use-command-bar.ts` hook to manage open/close state
- [ ] Listen for `Cmd+K` (Mac) / `Ctrl+K` (Windows/Linux) keydown events
- [ ] Toggle command bar visibility on shortcut press
- [ ] Close command bar on `Escape` key press
- [ ] Close command bar when clicking outside the dialog
- [ ] Prevent default browser behavior for Cmd+K

## T3: Implement entity search: threads, tasks, projects, repositories

- [ ] Create a unified search API endpoint or use existing endpoints
- [ ] Search threads by title, ID, and status
- [ ] Search tasks by title, ID, and status
- [ ] Search projects by name
- [ ] Search repositories by name and URL
- [ ] Display results grouped by entity type with appropriate icons

## T4: Implement quick actions: Create Thread, Create Task, Switch Workspace

- [ ] Add "Create Thread" action that opens new thread dialog
- [ ] Add "Create Task" action that opens new task dialog
- [ ] Add "Switch Workspace" action that shows workspace list
- [ ] Show quick actions when search input is empty
- [ ] Show quick actions with keyboard shortcuts (if applicable)

## T5: Implement recent history (last 10 accessed items)

- [ ] Track recently accessed entities in localStorage
- [ ] Store entity type, ID, title, and last accessed timestamp
- [ ] Show recent history section when search input is empty
- [ ] Limit to last 10 items
- [ ] Update history when user navigates to an entity

## T6: Implement fuzzy search with scoring

- [ ] Implement fuzzy matching algorithm (or use a library like `fuse.js`)
- [ ] Score results by relevance (exact match > starts with > contains > fuzzy)
- [ ] Highlight matched characters in search results
- [ ] Sort results by score, with most relevant first
- [ ] Debounce search input to avoid excessive API calls
